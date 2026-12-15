"""
AUREL Stage 0 Concurrency & Direct PostgREST Verification Harness
Tests G05-PostgREST, G06-5 (Server-Side Lock-Contention + Post-Lock clock_timestamp Proof),
and G06-6 (2-Connection Concurrent Body Ledger Issuance Race).

DO NOT RUN until Migrations 0005 & 0006 are explicitly approved and pushed to Dev.
Run from repo root:
    python supabase/tests/verify_m22_stage0_concurrency.py
"""

import json
import subprocess
import time
import urllib.request
import urllib.error
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor

# Load frontend/.env safely without printing secrets
ENV = {}
with open("frontend/.env", "r", encoding="utf-8") as f:
    for line in f:
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        ENV[k.strip()] = v.strip()

SUPA_URL = ENV["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/")
ANON_KEY = ENV["NEXT_PUBLIC_SUPABASE_ANON_KEY"]
SVC_KEY = ENV["SUPABASE_SERVICE_ROLE_KEY"]


def supa_req(method, path, key, bearer=None, body=None, prefer=None):
    headers = {
        "apikey": key,
        "Authorization": f"Bearer {bearer or key}",
        "Content-Type": "application/json",
    }
    if prefer:
        headers["Prefer"] = prefer
    req = urllib.request.Request(
        f"{SUPA_URL}{path}",
        data=json.dumps(body).encode("utf-8") if body is not None else None,
        method=method,
        headers=headers,
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            raw = resp.read().decode("utf-8")
            return resp.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8")
        try:
            parsed = json.loads(raw) if raw else {"raw": raw}
        except Exception:
            parsed = {"raw": raw}
        return e.code, parsed


def supa_admin(method, path, body=None, prefer=None):
    st, data = supa_req(method, path, SVC_KEY, SVC_KEY, body, prefer=prefer)
    if st >= 400:
        raise RuntimeError(f"Admin {method} {path} failed ({st}): {data}")
    return data


def signin_jwt(email, password):
    st, data = supa_req(
        "POST",
        "/auth/v1/token?grant_type=password",
        ANON_KEY,
        ANON_KEY,
        {"email": email, "password": password},
    )
    assert st == 200, f"Signin failed: {st} {data}"
    return data["access_token"]


def parse_pg_ts(iso_str):
    import re
    s = iso_str.strip().replace(" ", "T")
    if s.endswith("Z"):
        s = s[:-1] + "+00:00"
    elif s.endswith("+00"):
        s = s + ":00"
    # Python 3.10 datetime.fromisoformat requires 3 or 6 fractional digits
    s = re.sub(r"\.(\d+)(?=[+-]\d{2}:\d{2}$)", lambda m: "." + m.group(1).ljust(6, "0")[:6], s)
    return datetime.fromisoformat(s)


created_users = []
pw = "AurelStage0Pass!2026"
ts = int(time.time())


def create_test_user(tag):
    email = f"qa_s0_{tag}_{ts}@aurel.test"
    u = supa_admin("POST", "/auth/v1/admin/users", {
        "email": email,
        "password": pw,
        "email_confirm": True,
        "user_metadata": {"full_name": f"Stage0 {tag}"},
    })
    uid = u["id"]
    created_users.append(uid)
    jwt = signin_jwt(email, pw)
    return {"id": uid, "email": email, "jwt": jwt}


try:
    # =========================================================================
    # 1. Direct PostgREST Cross-User meal_items Verification (Migration 0005)
    # =========================================================================
    ua = create_test_user("a")
    ub = create_test_user("b")
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    log_a = supa_admin("POST", "/rest/v1/daily_nutrition_logs", {"user_id": ua["id"], "log_date": today}, prefer="return=representation")[0]
    log_b = supa_admin("POST", "/rest/v1/daily_nutrition_logs", {"user_id": ub["id"], "log_date": today}, prefer="return=representation")[0]

    # A inserts valid meal into own log -> 201
    st_ok, meal_a = supa_req("POST", "/rest/v1/meal_items", ANON_KEY, ua["jwt"], {
        "daily_log_id": log_a["id"], "user_id": ua["id"], "dish_name": "Valid Meal", "calories": 400,
    }, prefer="return=representation")
    assert st_ok == 201, f"Owner POST failed: {st_ok} {meal_a}"
    meal_a_id = meal_a[0]["id"]

    # A attempts cross-user INSERT into B's daily_log_id -> 403 / 42501
    st_xins, _ = supa_req("POST", "/rest/v1/meal_items", ANON_KEY, ua["jwt"], {
        "daily_log_id": log_b["id"], "user_id": ua["id"], "dish_name": "Spoof", "calories": 200,
    })
    assert st_xins == 403, f"Expected 403 on cross-user POST meal_items, got {st_xins}"

    # A attempts cross-user UPDATE re-parenting meal_a to B's daily_log_id -> 403 / 42501
    st_xupd, _ = supa_req("PATCH", f"/rest/v1/meal_items?id=eq.{meal_a_id}", ANON_KEY, ua["jwt"], {
        "daily_log_id": log_b["id"],
    })
    assert st_xupd == 403, f"Expected 403 on cross-user PATCH meal_items, got {st_xupd}"
    print("PASS [G05-PostgREST]: Direct PostgREST owner POST succeeded (201); cross-user POST (403) and PATCH re-parent (403) blocked.")

    # =========================================================================
    # 2. G06-5: Server-Side Lock-Contention + Post-Lock clock_timestamp() Proof
    # Connection 1 acquires user_wallets FOR UPDATE inside a session-local
    # pg_temp function, then polls pg_stat_activity + pg_blocking_pids(pid)
    # specifically matching:
    #   * a.pid <> pg_backend_pid()
    #   * pg_backend_pid() = ANY(pg_blocking_pids(a.pid))
    #   * a.wait_event_type = 'Lock'
    #   * a.query ILIKE '%rpc_issue_prestige_credits%'
    #   * a.query ILIKE '%' || v_probe_tag || '%' (unique request token)
    # Only AFTER observing that exact RPC request blocked on Lock does
    # Connection 1 sleep 0.5s, capture server-side t_release := clock_timestamp(),
    # and commit (releasing the lock).
    u_lock = create_test_user("lock")
    probe_tag = f"G06_5_PROBE_{ts}"
    lock_sql = (
        f"CREATE OR REPLACE FUNCTION pg_temp.g06_hold_and_observe(p_uid UUID, p_probe_tag TEXT) "
        f"RETURNS TABLE(waiter_blocked BOOLEAN, t_release TIMESTAMPTZ, blocked_wait_event TEXT) "
        f"LANGUAGE plpgsql AS $$ "
        f"DECLARE "
        f"  v_blocked BOOLEAN := FALSE; "
        f"  v_wait_event TEXT := NULL; "
        f"  v_i INTEGER; "
        f"BEGIN "
        f"  PERFORM 1 FROM public.user_wallets WHERE user_id = p_uid FOR UPDATE; "
        f"  FOR v_i IN 1..150 LOOP "
        f"    PERFORM pg_stat_clear_snapshot(); "
        f"    SELECT TRUE, a.wait_event "
        f"    INTO v_blocked, v_wait_event "
        f"    FROM pg_stat_activity a "
        f"    WHERE a.pid <> pg_backend_pid() "
        f"      AND pg_backend_pid() = ANY(pg_blocking_pids(a.pid)) "
        f"      AND a.wait_event_type = 'Lock' "
        f"      AND a.query ILIKE '%rpc_issue_prestige_credits%' "
        f"      AND a.query ILIKE '%' || p_probe_tag || '%' "
        f"    LIMIT 1; "
        f"    EXIT WHEN COALESCE(v_blocked, FALSE); "
        f"    PERFORM pg_sleep(0.1); "
        f"  END LOOP; "
        f"  IF COALESCE(v_blocked, FALSE) THEN "
        f"    PERFORM pg_sleep(0.5); "
        f"  END IF; "
        f"  RETURN QUERY SELECT COALESCE(v_blocked, FALSE), clock_timestamp(), v_wait_event; "
        f"END; "
        f"$$; "
        f"SELECT waiter_blocked, t_release, blocked_wait_event "
        f"FROM pg_temp.g06_hold_and_observe('{u_lock['id']}', '{probe_tag}');"
    )

    def hold_wallet_lock_and_observe():
        proc = subprocess.run(
            ["npx.cmd", "-y", "supabase@latest", "db", "query", "--remote", "--yes", lock_sql],
            capture_output=True,
            text=True,
            check=True,
        )
        raw = proc.stdout
        parsed = json.loads(raw[raw.index("{"):])
        row = parsed["rows"][0]
        return bool(row["waiter_blocked"]), parse_pg_ts(row["t_release"]), row.get("blocked_wait_event")

    def call_body_ledger_via_dedicated_sql_conn():
        # Dedicated second SQL connection executing direct SQL with literal
        # rpc_issue_prestige_credits + literal probe_tag so pg_stat_activity.query
        # is never obscured by PostgREST prepared-statement bind parameters.
        time.sleep(2.5)
        rpc_sql = (
            f"SELECT * FROM public.rpc_issue_prestige_credits("
            f"'{u_lock['id']}'::uuid, 150, 'body_ledger', NULL, 'G06-5 Post-Lock Proof [{probe_tag}]');"
        )
        proc = subprocess.run(
            ["npx.cmd", "-y", "supabase@latest", "db", "query", "--remote", "--yes", rpc_sql],
            capture_output=True,
            text=True,
            check=True,
        )
        raw = proc.stdout
        parsed = json.loads(raw[raw.index("{"):])
        return parsed["rows"]

    with ThreadPoolExecutor(max_workers=2) as pool:
        f_lock = pool.submit(hold_wallet_lock_and_observe)
        f_rpc = pool.submit(call_body_ledger_via_dedicated_sql_conn)
        waiter_blocked, t_release, blocked_wait_event = f_lock.result()
        rpc_rows = f_rpc.result()

    assert len(rpc_rows) == 1 and rpc_rows[0]["amount_pc"] == 150 and rpc_rows[0]["was_duplicate"] is False, (
        f"G06-5 RPC unexpected rows: {rpc_rows}"
    )
    assert waiter_blocked is True, (
        f"G06-5 FAILED: pg_stat_activity did NOT observe rpc_issue_prestige_credits ({probe_tag}) "
        f"blocked on wait_event_type='Lock' by Connection 1."
    )

    # Pure PostgreSQL server-to-server timestamp assertion
    ledger_row = supa_admin("GET", f"/rest/v1/credit_ledger?user_id=eq.{u_lock['id']}&select=created_at,amount_pc")[0]
    created_at = parse_pg_ts(ledger_row["created_at"])
    assert created_at >= t_release, (
        f"G06-5 FAILED: credit_ledger.created_at ({created_at.isoformat()}) < server t_release ({t_release.isoformat()})! "
        f"Timestamp was captured BEFORE lock release."
    )
    print(
        f"PASS [G06-5]: Server-side lock contention verified for rpc_issue_prestige_credits [{probe_tag}] "
        f"(wait_event_type=Lock, wait_event={blocked_wait_event}); "
        f"credit_ledger.created_at ({created_at.isoformat()}) >= server t_release ({t_release.isoformat()})."
    )

    # =========================================================================
    # 3. G06-6: Two-Connection Concurrent Body Ledger Issuance Race
    # =========================================================================
    u_race = create_test_user("race")

    def fire_body_ledger(_):
        return supa_req("POST", "/rest/v1/rpc/rpc_issue_prestige_credits", SVC_KEY, SVC_KEY, {
            "p_user_id": u_race["id"],
            "p_amount": 150,
            "p_source_type": "body_ledger",
            "p_reference_id": None,
            "p_description": "Body Ledger Monthly Check-in",
        })

    with ThreadPoolExecutor(max_workers=2) as pool:
        race_results = list(pool.map(fire_body_ledger, [1, 2]))

    assert all(r[0] == 200 for r in race_results), f"G06-6 FAILED: non-200 status in {race_results}"
    rows = [r[1][0] if isinstance(r[1], list) else r[1] for r in race_results]
    dup_flags = sorted(bool(r["was_duplicate"]) for r in rows)
    assert dup_flags == [False, True], f"G06-6 FAILED: expected [False, True], got {dup_flags} ({rows})"

    w_race = supa_admin("GET", f"/rest/v1/user_wallets?user_id=eq.{u_race['id']}&select=balance_pc,last_monthly_body_ym")[0]
    l_race = supa_admin("GET", f"/rest/v1/credit_ledger?user_id=eq.{u_race['id']}&select=id,amount_pc,source_type,idempotency_key")
    assert w_race["balance_pc"] == 150 and len(l_race) == 1, f"G06-6 FAILED: wallet={w_race}, ledger={l_race}"
    print(f"PASS [G06-6]: 2-connection concurrent Body Ledger race -> both HTTP 200, dup_flags=[False, True], wallet=150 PC, ledger=1 row ({l_race[0]['idempotency_key']}).")

finally:
    cleanup_errors = []
    for uid in created_users:
        try:
            supa_admin("POST", "/rest/v1/rpc/rpc_erase_account_data", {"p_user_id": uid})
        except Exception as e:
            cleanup_errors.append(f"rpc_erase_account_data({uid}): {e}")
        try:
            supa_admin("DELETE", f"/auth/v1/admin/users/{uid}")
        except Exception as e:
            cleanup_errors.append(f"auth.admin.deleteUser({uid}): {e}")

    if created_users:
        id_list = ",".join(created_users)
        rem_scoped = {
            "profiles": len(supa_admin("GET", f"/rest/v1/profiles?id=in.({id_list})&select=id")),
            "user_wallets": len(supa_admin("GET", f"/rest/v1/user_wallets?user_id=in.({id_list})&select=user_id")),
            "credit_ledger": len(supa_admin("GET", f"/rest/v1/credit_ledger?user_id=in.({id_list})&select=id")),
            "daily_nutrition_logs": len(supa_admin("GET", f"/rest/v1/daily_nutrition_logs?user_id=in.({id_list})&select=id")),
            "meal_items": len(supa_admin("GET", f"/rest/v1/meal_items?user_id=in.({id_list})&select=id")),
        }
    else:
        rem_scoped = {}

    print("CLEANUP_SCOPED_REMAINING:", json.dumps(rem_scoped))
    if cleanup_errors:
        print("CLEANUP_ERRORS:", json.dumps(cleanup_errors))
        raise RuntimeError(f"Cleanup encountered errors: {cleanup_errors}")
    if rem_scoped and not all(v == 0 for v in rem_scoped.values()):
        raise RuntimeError(f"Non-zero scoped cleanup state for synthetic test users: {rem_scoped}")
