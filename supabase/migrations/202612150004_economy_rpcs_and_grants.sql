-- ==============================================================================
-- AUREL MIGRATION 0004: HARDENED ECONOMY RPCs & STRICT EXECUTION GRANTS (REV 2)
-- ==============================================================================

-- 1. INTERNAL HELPER: _internal_issue_prestige_credits (NOT externally executable)
-- Ownership notes:
--   * streak_milestone (+250 PC every 7 consecutive days) is owned EXCLUSIVELY here
--     inside PostgreSQL; M2.2 Server Actions must NEVER separately issue streak_milestone.
--   * daily_discipline (+40 PC) is guarded by deterministic idempotency_key +
--     last_discipline_bonus_date so workout settlement and Dining Ledger confirmation
--     can safely evaluate it without risk of duplicate issuance.
CREATE OR REPLACE FUNCTION public._internal_issue_prestige_credits(
    p_user_id UUID,
    p_amount INTEGER,
    p_source_type TEXT,
    p_reference_id UUID,
    p_description TEXT
)
RETURNS TABLE (
    ledger_id UUID,
    amount_pc INTEGER,
    balance_after_pc INTEGER,
    membership_tier TEXT,
    was_duplicate BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_tz TEXT;
    v_local_now TIMESTAMP;
    v_local_date DATE;
    v_iso_week TEXT;
    v_year_month TEXT;
    v_wallet public.user_wallets%ROWTYPE;
    v_idempotency_key TEXT;
    v_existing public.credit_ledger%ROWTYPE;
    v_new_balance INTEGER;
    v_new_lifetime INTEGER;
    v_new_tier TEXT;
    v_new_streak INTEGER;
    v_new_best_streak INTEGER;
    v_streak_start DATE;
    v_streak_cycle INTEGER;
    v_inserted_id UUID;
    v_streak_bonus_key TEXT;
    v_streak_bonus_tier TEXT;
BEGIN
    IF p_user_id IS NULL THEN
        RAISE EXCEPTION 'invalid_user_id' USING ERRCODE = '22023';
    END IF;
    IF p_amount IS NULL OR p_amount <= 0 THEN
        RAISE EXCEPTION 'invalid_credit_amount' USING ERRCODE = '22023';
    END IF;
    IF p_source_type NOT IN (
        'workout_settled',
        'nutrition_adherence',
        'daily_discipline',
        'streak_milestone',
        'weekly_objective',
        'body_ledger'
    ) THEN
        RAISE EXCEPTION 'invalid_reward_source_type: %', p_source_type USING ERRCODE = '22023';
    END IF;

    -- Derive account local periods strictly inside PostgreSQL (no caller-supplied dates)
    SELECT COALESCE(p.timezone, 'UTC') INTO v_tz
    FROM public.profiles p
    WHERE p.id = p_user_id;

    IF v_tz IS NULL THEN
        RAISE EXCEPTION 'profile_not_found' USING ERRCODE = 'P0002';
    END IF;

    v_local_now := NOW() AT TIME ZONE v_tz;
    v_local_date := v_local_now::DATE;
    v_iso_week := TO_CHAR(v_local_now, 'IYYY-"W"IW');
    v_year_month := TO_CHAR(v_local_now, 'YYYY-MM');

    -- Lock member's single wallet row to serialize all balance & period checks
    SELECT * INTO v_wallet
    FROM public.user_wallets w
    WHERE w.user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'wallet_not_found' USING ERRCODE = 'P0002';
    END IF;

    -- Build deterministic server-side idempotency key per source type
    IF p_source_type IN ('workout_settled', 'nutrition_adherence', 'daily_discipline') THEN
        v_idempotency_key := p_source_type || ':' || p_user_id::TEXT || ':' || TO_CHAR(v_local_date, 'YYYY-MM-DD');
    ELSIF p_source_type = 'weekly_objective' THEN
        v_idempotency_key := p_source_type || ':' || p_user_id::TEXT || ':' || v_iso_week;
    ELSIF p_source_type = 'body_ledger' THEN
        v_idempotency_key := p_source_type || ':' || p_user_id::TEXT || ':' || v_year_month;
    ELSIF p_source_type = 'streak_milestone' THEN
        v_streak_cycle := GREATEST(1, v_wallet.current_streak / 7);
        v_idempotency_key := p_source_type || ':' || p_user_id::TEXT || ':' ||
            COALESCE(TO_CHAR(v_wallet.streak_started_date, 'YYYY-MM-DD'), TO_CHAR(v_local_date, 'YYYY-MM-DD')) ||
            ':' || v_streak_cycle::TEXT;
    END IF;

    -- Check user-scoped idempotency & validate exact transaction context
    SELECT * INTO v_existing
    FROM public.credit_ledger cl
    WHERE cl.user_id = p_user_id
      AND cl.idempotency_key = v_idempotency_key;

    IF FOUND THEN
        IF v_existing.entry_type <> 'earn'
           OR v_existing.source_type <> p_source_type
           OR v_existing.amount_pc <> p_amount
           OR v_existing.reference_id IS DISTINCT FROM p_reference_id THEN
            RAISE EXCEPTION 'idempotency_key_conflict'
                USING ERRCODE = '23505',
                      DETAIL = 'Idempotency key already used with different reward context.';
        END IF;

        RETURN QUERY
        SELECT v_existing.id, v_existing.amount_pc, v_existing.balance_after_pc, v_wallet.membership_tier, TRUE;
        RETURN;
    END IF;

    -- Enforce period-level monotonic guards against timezone backward shifting
    IF p_source_type = 'workout_settled'
       AND v_wallet.last_workout_reward_date IS NOT NULL
       AND v_local_date <= v_wallet.last_workout_reward_date THEN
        RAISE EXCEPTION 'reward_period_already_settled' USING ERRCODE = 'P0001';
    ELSIF p_source_type = 'nutrition_adherence'
       AND v_wallet.last_nutrition_reward_date IS NOT NULL
       AND v_local_date <= v_wallet.last_nutrition_reward_date THEN
        RAISE EXCEPTION 'reward_period_already_settled' USING ERRCODE = 'P0001';
    ELSIF p_source_type = 'daily_discipline'
       AND v_wallet.last_discipline_bonus_date IS NOT NULL
       AND v_local_date <= v_wallet.last_discipline_bonus_date THEN
        RAISE EXCEPTION 'reward_period_already_settled' USING ERRCODE = 'P0001';
    ELSIF p_source_type = 'weekly_objective'
       AND v_wallet.last_weekly_objective_iso IS NOT NULL
       AND v_iso_week <= v_wallet.last_weekly_objective_iso THEN
        RAISE EXCEPTION 'reward_period_already_settled' USING ERRCODE = 'P0001';
    ELSIF p_source_type = 'body_ledger'
       AND v_wallet.last_monthly_body_ym IS NOT NULL
       AND v_year_month <= v_wallet.last_monthly_body_ym THEN
        RAISE EXCEPTION 'reward_period_already_settled' USING ERRCODE = 'P0001';
    END IF;

    -- Calculate updated balance & membership tier
    v_new_balance := v_wallet.balance_pc + p_amount;
    v_new_lifetime := v_wallet.lifetime_earned_pc + p_amount;
    v_new_tier := CASE
        WHEN v_new_lifetime >= 50000 THEN 'noir_reserve'
        WHEN v_new_lifetime >= 20000 THEN 'connoisseur'
        WHEN v_new_lifetime >= 5000 THEN 'patron'
        ELSE 'initiate'
    END;

    -- Update Discipline Streak monotonically on daily activity rewards
    v_new_streak := v_wallet.current_streak;
    v_new_best_streak := v_wallet.best_streak;
    v_streak_start := v_wallet.streak_started_date;

    IF p_source_type IN ('workout_settled', 'nutrition_adherence') THEN
        IF v_wallet.last_streak_activity_date IS NULL THEN
            v_new_streak := 1;
            v_streak_start := v_local_date;
        ELSIF v_local_date = v_wallet.last_streak_activity_date + 1 THEN
            v_new_streak := v_wallet.current_streak + 1;
        ELSIF v_local_date > v_wallet.last_streak_activity_date + 1 THEN
            v_new_streak := 1;
            v_streak_start := v_local_date;
        END IF;
        v_new_best_streak := GREATEST(v_new_best_streak, v_new_streak);
    END IF;

    UPDATE public.user_wallets
    SET
        balance_pc = v_new_balance,
        lifetime_earned_pc = v_new_lifetime,
        membership_tier = v_new_tier,
        current_streak = v_new_streak,
        best_streak = v_new_best_streak,
        streak_started_date = v_streak_start,
        last_streak_activity_date = CASE
            WHEN p_source_type IN ('workout_settled', 'nutrition_adherence')
                 AND (last_streak_activity_date IS NULL OR v_local_date > last_streak_activity_date)
            THEN v_local_date
            ELSE last_streak_activity_date
        END,
        last_workout_reward_date = CASE WHEN p_source_type = 'workout_settled' THEN v_local_date ELSE last_workout_reward_date END,
        last_nutrition_reward_date = CASE WHEN p_source_type = 'nutrition_adherence' THEN v_local_date ELSE last_nutrition_reward_date END,
        last_discipline_bonus_date = CASE WHEN p_source_type = 'daily_discipline' THEN v_local_date ELSE last_discipline_bonus_date END,
        last_weekly_objective_iso = CASE WHEN p_source_type = 'weekly_objective' THEN v_iso_week ELSE last_weekly_objective_iso END,
        last_monthly_body_ym = CASE WHEN p_source_type = 'body_ledger' THEN v_year_month ELSE last_monthly_body_ym END,
        updated_at = NOW()
    WHERE user_id = p_user_id;

    INSERT INTO public.credit_ledger (
        user_id,
        entry_type,
        amount_pc,
        balance_after_pc,
        source_type,
        reference_id,
        idempotency_key,
        description
    )
    VALUES (
        p_user_id,
        'earn',
        p_amount,
        v_new_balance,
        p_source_type,
        p_reference_id,
        v_idempotency_key,
        p_description
    )
    RETURNING id INTO v_inserted_id;

    -- DB-owned 7-Day Discipline Streak Milestone (+250 PC) when streak advances to a multiple of 7
    IF p_source_type IN ('workout_settled', 'nutrition_adherence')
       AND v_new_streak > v_wallet.current_streak
       AND v_new_streak > 0
       AND (v_new_streak % 7) = 0 THEN
        v_streak_cycle := v_new_streak / 7;
        v_streak_bonus_key := 'streak_milestone:' || p_user_id::TEXT || ':' ||
            TO_CHAR(v_streak_start, 'YYYY-MM-DD') || ':' || v_streak_cycle::TEXT;

        IF NOT EXISTS (
            SELECT 1 FROM public.credit_ledger
            WHERE user_id = p_user_id AND idempotency_key = v_streak_bonus_key
        ) THEN
            v_new_balance := v_new_balance + 250;
            v_new_lifetime := v_new_lifetime + 250;
            v_streak_bonus_tier := CASE
                WHEN v_new_lifetime >= 50000 THEN 'noir_reserve'
                WHEN v_new_lifetime >= 20000 THEN 'connoisseur'
                WHEN v_new_lifetime >= 5000 THEN 'patron'
                ELSE 'initiate'
            END;
            v_new_tier := v_streak_bonus_tier;

            UPDATE public.user_wallets
            SET
                balance_pc = v_new_balance,
                lifetime_earned_pc = v_new_lifetime,
                membership_tier = v_new_tier,
                updated_at = NOW()
            WHERE user_id = p_user_id;

            INSERT INTO public.credit_ledger (
                user_id,
                entry_type,
                amount_pc,
                balance_after_pc,
                source_type,
                reference_id,
                idempotency_key,
                description
            )
            VALUES (
                p_user_id,
                'earn',
                250,
                v_new_balance,
                'streak_milestone',
                NULL,
                v_streak_bonus_key,
                v_new_streak::TEXT || '-Day Discipline Streak Milestone'
            );
        END IF;
    END IF;

    RETURN QUERY
    SELECT v_inserted_id, p_amount, v_new_balance, v_new_tier, FALSE;
END;
$$;

REVOKE ALL ON FUNCTION public._internal_issue_prestige_credits(UUID, INTEGER, TEXT, UUID, TEXT)
    FROM PUBLIC, anon, authenticated, service_role;

-- 2. SERVICE-ROLE WRAPPER: rpc_issue_prestige_credits (service_role ONLY)
-- Note: Rejects 'streak_milestone' so M2.2 Server Actions cannot duplicate DB-owned streak rewards.
CREATE OR REPLACE FUNCTION public.rpc_issue_prestige_credits(
    p_user_id UUID,
    p_amount INTEGER,
    p_source_type TEXT,
    p_reference_id UUID,
    p_description TEXT
)
RETURNS TABLE (
    ledger_id UUID,
    amount_pc INTEGER,
    balance_after_pc INTEGER,
    membership_tier TEXT,
    was_duplicate BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
    IF p_source_type = 'streak_milestone' THEN
        RAISE EXCEPTION 'streak_milestone_is_db_managed'
            USING ERRCODE = '42501',
                  DETAIL = '7-Day Discipline Streak milestones are issued automatically inside PostgreSQL.';
    END IF;

    RETURN QUERY
    SELECT * FROM public._internal_issue_prestige_credits(
        p_user_id, p_amount, p_source_type, p_reference_id, p_description
    );
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_issue_prestige_credits(UUID, INTEGER, TEXT, UUID, TEXT)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_issue_prestige_credits(UUID, INTEGER, TEXT, UUID, TEXT)
    TO service_role;

-- 3. USER-FACING RPC: rpc_start_workout_session (authenticated ONLY)
-- Derives prescribed total_sets server-side from workout_day_exercises for scheduled days.
CREATE OR REPLACE FUNCTION public.rpc_start_workout_session(
    p_workout_day_id UUID DEFAULT NULL,
    p_session_label TEXT DEFAULT NULL,
    p_total_sets INTEGER DEFAULT 0
)
RETURNS public.workout_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_tz TEXT;
    v_local_date DATE;
    v_plan_id UUID := NULL;
    v_plan_days INTEGER := NULL;
    v_prescribed_sets INTEGER := 0;
    v_final_total_sets INTEGER := 0;
    v_row public.workout_sessions%ROWTYPE;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'unauthenticated' USING ERRCODE = '42501';
    END IF;
    IF p_total_sets IS NULL OR p_total_sets < 0 THEN
        RAISE EXCEPTION 'invalid_total_sets' USING ERRCODE = '22023';
    END IF;

    SELECT COALESCE(timezone, 'UTC') INTO v_tz
    FROM public.profiles WHERE id = v_user_id;

    v_local_date := (NOW() AT TIME ZONE COALESCE(v_tz, 'UTC'))::DATE;

    -- If linked to a scheduled workout day, verify ownership under active plan & derive prescribed sets server-side
    IF p_workout_day_id IS NOT NULL THEN
        SELECT wp.id, wp.days_per_week
        INTO v_plan_id, v_plan_days
        FROM public.workout_days wd
        JOIN public.workout_plans wp ON wp.id = wd.plan_id
        WHERE wd.id = p_workout_day_id
          AND wp.user_id = v_user_id
          AND wp.is_active = TRUE;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'unauthorized_workout_day'
                USING ERRCODE = '42501';
        END IF;

        SELECT COALESCE(SUM(wde.sets), 0)::INTEGER INTO v_prescribed_sets
        FROM public.workout_day_exercises wde
        WHERE wde.day_id = p_workout_day_id;

        v_final_total_sets := CASE
            WHEN v_prescribed_sets > 0 THEN v_prescribed_sets
            ELSE p_total_sets
        END;
    ELSE
        v_final_total_sets := p_total_sets;
    END IF;

    INSERT INTO public.workout_sessions (
        user_id,
        workout_plan_id,
        workout_day_id,
        plan_days_per_week_snapshot,
        session_date,
        session_label,
        completed_sets,
        total_sets,
        duration_minutes,
        is_timer_session,
        started_at,
        settled_at,
        verification_status
    )
    VALUES (
        v_user_id,
        v_plan_id,
        p_workout_day_id,
        v_plan_days,
        v_local_date,
        p_session_label,
        0,
        v_final_total_sets,
        NULL,
        TRUE,
        NOW(),
        NULL,
        'self_reported'
    )
    RETURNING * INTO v_row;

    RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_start_workout_session(UUID, TEXT, INTEGER)
    FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.rpc_start_workout_session(UUID, TEXT, INTEGER)
    TO authenticated;

-- 4. USER-FACING RPC: rpc_log_self_reported_workout (authenticated ONLY — 0 PC)
-- Validates ownership of p_workout_day_id without leaking existence of other users' UUIDs.
CREATE OR REPLACE FUNCTION public.rpc_log_self_reported_workout(
    p_workout_day_id UUID DEFAULT NULL,
    p_session_label TEXT DEFAULT NULL,
    p_completed_sets INTEGER DEFAULT 0,
    p_total_sets INTEGER DEFAULT 0
)
RETURNS public.workout_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_tz TEXT;
    v_local_date DATE;
    v_plan_id UUID := NULL;
    v_row public.workout_sessions%ROWTYPE;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'unauthenticated' USING ERRCODE = '42501';
    END IF;
    IF p_completed_sets < 0 OR p_total_sets < 0 THEN
        RAISE EXCEPTION 'invalid_set_counts' USING ERRCODE = '22023';
    END IF;

    -- Validate p_workout_day_id belongs to v_user_id (generic 42501 prevents cross-tenant UUID oracle)
    IF p_workout_day_id IS NOT NULL THEN
        SELECT wp.id INTO v_plan_id
        FROM public.workout_days wd
        JOIN public.workout_plans wp ON wp.id = wd.plan_id
        WHERE wd.id = p_workout_day_id
          AND wp.user_id = v_user_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'unauthorized_workout_day'
                USING ERRCODE = '42501';
        END IF;
    END IF;

    SELECT COALESCE(timezone, 'UTC') INTO v_tz
    FROM public.profiles WHERE id = v_user_id;

    v_local_date := (NOW() AT TIME ZONE COALESCE(v_tz, 'UTC'))::DATE;

    INSERT INTO public.workout_sessions (
        user_id,
        workout_plan_id,
        workout_day_id,
        session_date,
        session_label,
        completed_sets,
        total_sets,
        duration_minutes,
        is_timer_session,
        started_at,
        settled_at,
        verification_status
    )
    VALUES (
        v_user_id,
        v_plan_id,
        p_workout_day_id,
        v_local_date,
        p_session_label,
        p_completed_sets,
        p_total_sets,
        NULL,
        FALSE,
        NOW(),
        NOW(),
        'self_reported'
    )
    RETURNING * INTO v_row;

    RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_log_self_reported_workout(UUID, TEXT, INTEGER, INTEGER)
    FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.rpc_log_self_reported_workout(UUID, TEXT, INTEGER, INTEGER)
    TO authenticated;

-- 5. USER-FACING RPC: rpc_update_workout_session_progress (authenticated ONLY)
-- Prohibits reducing total_sets (and prohibits any change to total_sets on scheduled sessions).
CREATE OR REPLACE FUNCTION public.rpc_update_workout_session_progress(
    p_session_id UUID,
    p_completed_sets INTEGER,
    p_total_sets INTEGER DEFAULT NULL,
    p_session_label TEXT DEFAULT NULL
)
RETURNS public.workout_sessions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_row public.workout_sessions%ROWTYPE;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'unauthenticated' USING ERRCODE = '42501';
    END IF;
    IF p_completed_sets IS NULL OR p_completed_sets < 0 THEN
        RAISE EXCEPTION 'invalid_completed_sets' USING ERRCODE = '22023';
    END IF;
    IF p_total_sets IS NOT NULL AND p_total_sets < 0 THEN
        RAISE EXCEPTION 'invalid_total_sets' USING ERRCODE = '22023';
    END IF;

    SELECT * INTO v_row
    FROM public.workout_sessions
    WHERE id = p_session_id AND user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'workout_session_not_found' USING ERRCODE = 'P0002';
    END IF;
    IF v_row.settled_at IS NOT NULL THEN
        RAISE EXCEPTION 'workout_session_already_settled' USING ERRCODE = '42501';
    END IF;

    -- Prevent shrinking completion requirements
    IF p_total_sets IS NOT NULL THEN
        IF v_row.workout_day_id IS NOT NULL AND p_total_sets <> v_row.total_sets THEN
            RAISE EXCEPTION 'scheduled_total_sets_immutable'
                USING ERRCODE = '42501',
                      DETAIL = 'Prescribed total_sets for scheduled workout sessions cannot be altered.';
        END IF;
        IF p_total_sets < v_row.total_sets THEN
            RAISE EXCEPTION 'cannot_reduce_total_sets'
                USING ERRCODE = '42501',
                      DETAIL = 'total_sets cannot be reduced below the session initial target.';
        END IF;
    END IF;

    UPDATE public.workout_sessions
    SET
        completed_sets = p_completed_sets,
        total_sets = COALESCE(p_total_sets, total_sets),
        session_label = COALESCE(p_session_label, session_label)
    WHERE id = p_session_id
    RETURNING * INTO v_row;

    RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_update_workout_session_progress(UUID, INTEGER, INTEGER, TEXT)
    FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.rpc_update_workout_session_progress(UUID, INTEGER, INTEGER, TEXT)
    TO authenticated;

-- 6. USER-FACING RPC: rpc_settle_workout_session (authenticated ONLY)
-- Handles multiple same-day valid sessions & mid-week plan switches without spurious 23505 aborts.
CREATE OR REPLACE FUNCTION public.rpc_settle_workout_session(
    p_session_id UUID
)
RETURNS TABLE (
    session_id UUID,
    verification_status TEXT,
    duration_minutes INTEGER,
    settled_at TIMESTAMPTZ,
    credited_pc INTEGER,
    ledger_id UUID
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_session public.workout_sessions%ROWTYPE;
    v_wallet public.user_wallets%ROWTYPE;
    v_elapsed_minutes INTEGER;
    v_status TEXT := 'self_reported';
    v_settled_at TIMESTAMPTZ := NOW();
    v_credited_pc INTEGER := 0;
    v_ledger_id UUID := NULL;
    v_tz TEXT;
    v_local_date DATE;
    v_iso_week TEXT;
    v_distinct_scheduled_days INTEGER;
    v_dining_confirmed BOOLEAN := FALSE;
    v_reward RECORD;
BEGIN
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'unauthenticated' USING ERRCODE = '42501';
    END IF;

    -- Lock wallet first, then session (consistent lock ordering prevents deadlocks)
    SELECT * INTO v_wallet
    FROM public.user_wallets w
    WHERE w.user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'wallet_not_found' USING ERRCODE = 'P0002';
    END IF;

    SELECT * INTO v_session
    FROM public.workout_sessions ws
    WHERE ws.id = p_session_id AND ws.user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'workout_session_not_found' USING ERRCODE = 'P0002';
    END IF;
    IF v_session.settled_at IS NOT NULL THEN
        RAISE EXCEPTION 'workout_session_already_settled' USING ERRCODE = '42501';
    END IF;

    -- Server-computed elapsed duration (never client-supplied)
    v_elapsed_minutes := GREATEST(0, FLOOR(EXTRACT(EPOCH FROM (v_settled_at - v_session.started_at)) / 60)::INTEGER);

    -- Assign verified_timer ONLY when started via server timer & within realistic window + threshold
    IF v_session.is_timer_session = TRUE
       AND v_elapsed_minutes BETWEEN 10 AND 240
       AND (
           (v_session.total_sets > 0 AND v_session.completed_sets >= CEIL(v_session.total_sets * 0.75))
           OR (v_session.total_sets = 0 AND v_elapsed_minutes >= 20)
       ) THEN
        v_status := 'verified_timer';
    END IF;

    UPDATE public.workout_sessions
    SET
        duration_minutes = v_elapsed_minutes,
        settled_at = v_settled_at,
        verification_status = v_status
    WHERE id = p_session_id;

    -- Only verified_timer sessions qualify for Prestige Credits
    IF v_status = 'verified_timer' THEN
        SELECT COALESCE(timezone, 'UTC') INTO v_tz FROM public.profiles WHERE id = v_user_id;
        v_local_date := (v_settled_at AT TIME ZONE COALESCE(v_tz, 'UTC'))::DATE;
        v_iso_week := TO_CHAR(v_settled_at AT TIME ZONE COALESCE(v_tz, 'UTC'), 'IYYY-"W"IW');

        -- (A) Daily workout reward (+120 PC): check monotonic date before issuing so 2nd same-day session settles cleanly with 0 extra PC
        IF v_wallet.last_workout_reward_date IS NULL OR v_local_date > v_wallet.last_workout_reward_date THEN
            SELECT * INTO v_reward
            FROM public._internal_issue_prestige_credits(
                v_user_id, 120, 'workout_settled', p_session_id,
                'Regimen settled — ' || COALESCE(v_session.session_label, 'Scheduled Session')
            );
            IF NOT v_reward.was_duplicate THEN
                v_credited_pc := v_reward.amount_pc;
                v_ledger_id := v_reward.ledger_id;
                UPDATE public.workout_sessions SET reward_ledger_id = v_ledger_id WHERE id = p_session_id;
            END IF;
        END IF;

        -- (B) Daily Discipline Bonus (+40 PC): if Dining Ledger is already confirmed today and bonus not yet issued
        IF v_wallet.last_discipline_bonus_date IS NULL OR v_local_date > v_wallet.last_discipline_bonus_date THEN
            SELECT EXISTS (
                SELECT 1
                FROM public.daily_nutrition_logs dnl
                WHERE dnl.user_id = v_user_id
                  AND dnl.log_date = v_local_date
                  AND dnl.checked_in_at IS NOT NULL
            ) INTO v_dining_confirmed;

            IF v_dining_confirmed THEN
                PERFORM public._internal_issue_prestige_credits(
                    v_user_id, 40, 'daily_discipline', p_session_id,
                    'Daily Discipline Bonus settled'
                );
            END IF;
        END IF;

        -- (C) Weekly Regimen Objective (+300 PC): evaluated INDEPENDENTLY of daily reward eligibility;
        -- counts DISTINCT scheduled days in v_iso_week using preserved session-start plan association.
        IF v_session.workout_day_id IS NOT NULL
           AND v_session.workout_plan_id IS NOT NULL
           AND v_session.plan_days_per_week_snapshot IS NOT NULL
           AND (v_wallet.last_weekly_objective_iso IS NULL OR v_iso_week > v_wallet.last_weekly_objective_iso) THEN
            SELECT COUNT(DISTINCT ws.session_date) INTO v_distinct_scheduled_days
            FROM public.workout_sessions ws
            WHERE ws.user_id = v_user_id
              AND ws.settled_at IS NOT NULL
              AND ws.verification_status = 'verified_timer'
              AND ws.workout_day_id IS NOT NULL
              AND ws.workout_plan_id IS NOT NULL
              AND TO_CHAR(ws.session_date, 'IYYY-"W"IW') = v_iso_week;

            IF v_distinct_scheduled_days >= v_session.plan_days_per_week_snapshot THEN
                PERFORM public._internal_issue_prestige_credits(
                    v_user_id, 300, 'weekly_objective', v_session.workout_plan_id,
                    'Weekly Regimen Objective settled (' || v_iso_week || ')'
                );
            END IF;
        END IF;
    END IF;

    RETURN QUERY
    SELECT p_session_id, v_status, v_elapsed_minutes, v_settled_at, v_credited_pc, v_ledger_id;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_settle_workout_session(UUID)
    FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.rpc_settle_workout_session(UUID)
    TO authenticated;

-- 7. PRIVILEGED ACCOUNT ERASURE RPC: rpc_erase_account_data (service_role ONLY)
CREATE OR REPLACE FUNCTION public.rpc_erase_account_data(
    p_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
    IF p_user_id IS NULL THEN
        RAISE EXCEPTION 'invalid_user_id' USING ERRCODE = '22023';
    END IF;

    -- Enable transaction-local erasure flag for trg_protect_credit_ledger_immutability
    PERFORM set_config('aurel.allow_account_erasure', 'true', TRUE);

    -- Delete in explicit dependency order (idempotent if already erased on retry)
    DELETE FROM public.workout_sessions WHERE user_id = p_user_id;
    DELETE FROM public.credit_ledger WHERE user_id = p_user_id;
    DELETE FROM public.user_wallets WHERE user_id = p_user_id;
    DELETE FROM public.profiles WHERE id = p_user_id;

    RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_erase_account_data(UUID)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.rpc_erase_account_data(UUID)
    TO service_role;
