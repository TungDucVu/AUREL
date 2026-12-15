-- ==============================================================================
-- AUREL M2.1-B — EXPANDED ADVERSARIAL SQL SECURITY & INTEGRITY TEST SUITE (REV 2)
-- Transactional (BEGIN ... ROLLBACK): leaves zero test records behind.
-- Execute in Supabase Dashboard -> SQL Editor OR via psql after migrations 0000-0004.
-- ==============================================================================

BEGIN;

-- Setup two isolated test users directly in auth.users (triggers handle_new_user)
INSERT INTO auth.users (id, email, raw_user_meta_data, aud, role)
VALUES
    ('11111111-1111-1111-1111-111111111111', 'member_a@aurel.test', '{"full_name":"Member A"}'::JSONB, 'authenticated', 'authenticated'),
    ('22222222-2222-2222-2222-222222222222', 'member_b@aurel.test', '{"full_name":"Member B"}'::JSONB, 'authenticated', 'authenticated')
ON CONFLICT (id) DO NOTHING;

-- Setup active workout plan & day with prescribed 12 sets for Member A, and a plan/day for Member B
INSERT INTO public.workout_plans (id, user_id, split_name, days_per_week, is_active)
VALUES
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', '11111111-1111-1111-1111-111111111111', 'Plan A (2d)', 2, TRUE),
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', '22222222-2222-2222-2222-222222222222', 'Plan B (4d)', 4, TRUE);

INSERT INTO public.workout_days (id, plan_id, day_number, day_name, focus_muscle_group)
VALUES
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaad1', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 1, 'Upper A', 'Upper Body'),
    ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbd1', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 1, 'Lower B', 'Lower Body');

INSERT INTO public.workout_day_exercises (day_id, order_index, exercise_name, target_muscle, sets)
VALUES
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaad1', 1, 'Bench Press', 'Chest', 6),
    ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaad1', 2, 'Row', 'Back', 6);

-- Setup storage test objects (1 for Member A, 1 for Member B)
INSERT INTO storage.objects (bucket_id, name, owner)
VALUES
    ('meal-photos', '11111111-1111-1111-1111-111111111111/lunch.jpg', '11111111-1111-1111-1111-111111111111'),
    ('body-vault', '22222222-2222-2222-2222-222222222222/private.jpg', '22222222-2222-2222-2222-222222222222');

-- T01: Auto-created wallets & 48-bit AUR- member codes
DO $$
DECLARE
    v_code TEXT;
BEGIN
    SELECT member_code INTO v_code FROM public.user_wallets WHERE user_id = '11111111-1111-1111-1111-111111111111';
    IF v_code IS NULL OR v_code !~ '^AUR-[0-9A-F]{12}$' THEN
        RAISE EXCEPTION 'FAIL [T01]: Expected 12-hex AUR- member code, got %', v_code;
    END IF;
    RAISE NOTICE 'PASS [T01]: Auto-wallet & 48-bit member_code (%) verified.', v_code;
END $$;

-- T02: Meal nutrition sync on INSERT, UPDATE, and DELETE
DO $$
DECLARE
    v_log_id UUID;
    v_meal_id UUID;
    v_cal NUMERIC;
BEGIN
    INSERT INTO public.daily_nutrition_logs (user_id, log_date)
    VALUES ('11111111-1111-1111-1111-111111111111', CURRENT_DATE)
    RETURNING id INTO v_log_id;

    INSERT INTO public.meal_items (daily_log_id, user_id, dish_name, meal_type, calories, protein_g, carbs_g, fat_g)
    VALUES (v_log_id, '11111111-1111-1111-1111-111111111111', 'Test Meal', 'lunch', 500, 40, 50, 15)
    RETURNING id INTO v_meal_id;

    SELECT consumed_calories INTO v_cal FROM public.daily_nutrition_logs WHERE id = v_log_id;
    IF v_cal <> 500 THEN RAISE EXCEPTION 'FAIL [T02-INSERT]: expected 500, got %', v_cal; END IF;

    UPDATE public.meal_items SET calories = 650 WHERE id = v_meal_id;
    SELECT consumed_calories INTO v_cal FROM public.daily_nutrition_logs WHERE id = v_log_id;
    IF v_cal <> 650 THEN RAISE EXCEPTION 'FAIL [T02-UPDATE]: expected 650, got %', v_cal; END IF;

    DELETE FROM public.meal_items WHERE id = v_meal_id;
    SELECT consumed_calories INTO v_cal FROM public.daily_nutrition_logs WHERE id = v_log_id;
    IF v_cal <> 0 THEN RAISE EXCEPTION 'FAIL [T02-DELETE]: expected 0, got %', v_cal; END IF;

    RAISE NOTICE 'PASS [T02]: meal_items INSERT/UPDATE/DELETE nutrition sync verified.';
END $$;

-- Switch to authenticated role as Member A
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', TRUE);
SELECT set_config('request.jwt.claim.role', 'authenticated', TRUE);

-- T03: Adversarial GUC spoofing & direct INSERT on workout_sessions MUST FAIL
DO $$
BEGIN
    PERFORM set_config('aurel.in_workout_rpc', 'true', TRUE);
    INSERT INTO public.workout_sessions (user_id, session_date, is_timer_session, verification_status, duration_minutes, settled_at)
    VALUES ('11111111-1111-1111-1111-111111111111', CURRENT_DATE, TRUE, 'verified_timer', 45, NOW());
    RAISE EXCEPTION 'FAIL [T03]: Direct INSERT into workout_sessions succeeded!';
EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS [T03]: Direct INSERT & GUC spoofing on workout_sessions blocked (42501).';
END $$;

-- T04: Adversarial direct DELETE & GUC spoofing on credit_ledger MUST FAIL
DO $$
BEGIN
    PERFORM set_config('aurel.allow_account_erasure', 'true', TRUE);
    DELETE FROM public.credit_ledger WHERE user_id = '11111111-1111-1111-1111-111111111111';
    RAISE EXCEPTION 'FAIL [T04]: Direct DELETE on credit_ledger succeeded!';
EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS [T04]: Direct DELETE & GUC spoofing on credit_ledger blocked (42501).';
END $$;

-- T05: Authenticated user CANNOT call service_role or internal RPCs
DO $$
BEGIN
    PERFORM public.rpc_issue_prestige_credits('11111111-1111-1111-1111-111111111111', 500, 'nutrition_adherence', NULL, 'Hack');
    RAISE EXCEPTION 'FAIL [T05a]: authenticated called rpc_issue_prestige_credits!';
EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS [T05a]: rpc_issue_prestige_credits blocked for authenticated.';
END $$;

DO $$
BEGIN
    PERFORM public.rpc_erase_account_data('22222222-2222-2222-2222-222222222222');
    RAISE EXCEPTION 'FAIL [T05b]: authenticated called rpc_erase_account_data!';
EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS [T05b]: rpc_erase_account_data blocked for authenticated.';
END $$;

DO $$
BEGIN
    PERFORM public._internal_issue_prestige_credits('11111111-1111-1111-1111-111111111111', 500, 'workout_settled', NULL, 'Hack');
    RAISE EXCEPTION 'FAIL [T05c]: authenticated called _internal_issue_prestige_credits!';
EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS [T05c]: _internal_issue_prestige_credits blocked for authenticated.';
END $$;

-- T06: Timezone guard blocks timezone_updated_at tampering & enforces 7-day cooldown
DO $$
BEGIN
    UPDATE public.profiles SET timezone_updated_at = NOW() - INTERVAL '30 days' WHERE id = '11111111-1111-1111-1111-111111111111';
    RAISE EXCEPTION 'FAIL [T06a]: Direct timezone_updated_at tampering succeeded!';
EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS [T06a]: Direct timezone_updated_at tampering blocked.';
END $$;

DO $$
BEGIN
    UPDATE public.profiles SET timezone = 'Asia/Ho_Chi_Minh' WHERE id = '11111111-1111-1111-1111-111111111111';
    BEGIN
        UPDATE public.profiles SET timezone = 'America/New_York' WHERE id = '11111111-1111-1111-1111-111111111111';
        RAISE EXCEPTION 'FAIL [T06b]: Second timezone change within 7 days succeeded!';
    EXCEPTION WHEN SQLSTATE 'P0001' THEN
        RAISE NOTICE 'PASS [T06b]: 7-day timezone cooldown enforced at DB level.';
    END;
END $$;

-- T07: Cross-user workout_day_id rejected identically (42501) in rpc_log_self_reported_workout (no UUID oracle)
DO $$
BEGIN
    PERFORM public.rpc_log_self_reported_workout('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbd1', 'Cross-user probe', 4, 4);
    RAISE EXCEPTION 'FAIL [T07a]: Cross-user workout_day_id accepted!';
EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS [T07a]: Cross-user workout_day_id rejected with 42501.';
END $$;

DO $$
BEGIN
    PERFORM public.rpc_log_self_reported_workout('99999999-9999-9999-9999-999999999999', 'Nonexistent probe', 4, 4);
    RAISE EXCEPTION 'FAIL [T07b]: Nonexistent workout_day_id accepted!';
EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'PASS [T07b]: Nonexistent workout_day_id rejected with identical 42501.';
END $$;

-- T08: Server-derived total_sets on scheduled session + total_sets reduction blocked
DO $$
DECLARE
    v_sched public.workout_sessions%ROWTYPE;
    v_unsched public.workout_sessions%ROWTYPE;
BEGIN
    -- Pass tampered p_total_sets = 1 for a 12-set scheduled day -> server MUST force 12
    v_sched := public.rpc_start_workout_session('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaad1', 'Upper A', 1);
    IF v_sched.total_sets <> 12 THEN
        RAISE EXCEPTION 'FAIL [T08a]: Expected server-derived total_sets=12, got %', v_sched.total_sets;
    END IF;

    -- Attempting to shrink scheduled total_sets MUST fail (42501)
    BEGIN
        PERFORM public.rpc_update_workout_session_progress(v_sched.id, 1, 1, NULL);
        RAISE EXCEPTION 'FAIL [T08b]: Shrinking scheduled total_sets succeeded!';
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;

    -- Legitimate completed_sets progress update succeeds
    v_sched := public.rpc_update_workout_session_progress(v_sched.id, 10, NULL, NULL);
    IF v_sched.completed_sets <> 10 THEN
        RAISE EXCEPTION 'FAIL [T08c]: Legitimate progress update failed';
    END IF;

    -- Unscheduled session cannot reduce total_sets below initial value
    v_unsched := public.rpc_start_workout_session(NULL, 'Ad-hoc', 8);
    BEGIN
        PERFORM public.rpc_update_workout_session_progress(v_unsched.id, 2, 2, NULL);
        RAISE EXCEPTION 'FAIL [T08d]: Reducing unscheduled total_sets succeeded!';
    EXCEPTION WHEN insufficient_privilege THEN
        NULL;
    END;

    RAISE NOTICE 'PASS [T08]: Server-derived total_sets & reduction prevention verified.';
END $$;

-- T09: Cross-user RLS isolation on user_wallets AND storage.objects
DO $$
DECLARE
    v_wallet_cnt INTEGER;
    v_own_obj INTEGER;
    v_other_obj INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_wallet_cnt FROM public.user_wallets WHERE user_id = '22222222-2222-2222-2222-222222222222';
    IF v_wallet_cnt <> 0 THEN RAISE EXCEPTION 'FAIL [T09a]: RLS leaked Member B wallet!'; END IF;

    SELECT COUNT(*) INTO v_own_obj FROM storage.objects WHERE bucket_id = 'meal-photos' AND name = '11111111-1111-1111-1111-111111111111/lunch.jpg';
    SELECT COUNT(*) INTO v_other_obj FROM storage.objects WHERE bucket_id = 'body-vault' AND name = '22222222-2222-2222-2222-222222222222/private.jpg';
    IF v_own_obj <> 1 OR v_other_obj <> 0 THEN
        RAISE EXCEPTION 'FAIL [T09b]: Storage RLS isolation failed (own=%, other=%)', v_own_obj, v_other_obj;
    END IF;

    RAISE NOTICE 'PASS [T09]: Cross-user RLS isolation on wallets & storage.objects verified.';
END $$;

-- T10: Multiple valid verified_timer sessions on the SAME DAY + Weekly Objective distinct-day & unscheduled exclusion
-- Step A: Backdate started_at by 30 mins as postgres (simulating real elapsed server time) for 3 sessions:
--   S1: Unscheduled valid verified_timer today -> claims +120 PC daily reward, does NOT count for weekly objective
--   S2: Scheduled valid verified_timer today -> 2nd session same day, settles cleanly as verified_timer with 0 extra daily PC, counts as Day 1 of weekly objective
--   S3: Scheduled valid verified_timer yesterday -> counts as Day 2 of weekly objective -> triggers +300 PC weekly objective!
RESET ROLE;

DO $$
DECLARE
    v_s1_id UUID;
    v_s2_id UUID;
    v_s3_id UUID;
BEGIN
    -- Create 3 timer sessions via postgres setup representing Member A's real timed sessions
    INSERT INTO public.workout_sessions (id, user_id, workout_plan_id, workout_day_id, plan_days_per_week_snapshot, session_date, session_label, completed_sets, total_sets, is_timer_session, started_at, settled_at, verification_status)
    VALUES
        ('10000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', NULL, NULL, NULL, (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE, 'Unscheduled Cardio', 0, 0, TRUE, NOW() - INTERVAL '30 minutes', NULL, 'self_reported'),
        ('10000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaad1', 2, (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE, 'Scheduled Day 1', 10, 12, TRUE, NOW() - INTERVAL '45 minutes', NULL, 'self_reported'),
        ('10000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaad1', 2, ((NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE - 1), 'Scheduled Day 2 (Prev Day in Same Week)', 10, 12, TRUE, NOW() - INTERVAL '50 minutes', NOW() - INTERVAL '10 minutes', 'verified_timer');
END $$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', TRUE);
SELECT set_config('request.jwt.claim.role', 'authenticated', TRUE);

DO $$
DECLARE
    v_r1 RECORD;
    v_r2 RECORD;
    v_bal INTEGER;
    v_weekly_rows INTEGER;
BEGIN
    -- Settle S1 (unscheduled, 30 min): awards +120 PC daily, 0 weekly
    SELECT * INTO v_r1 FROM public.rpc_settle_workout_session('10000000-0000-0000-0000-000000000001');
    IF v_r1.verification_status <> 'verified_timer' OR v_r1.credited_pc <> 120 THEN
        RAISE EXCEPTION 'FAIL [T10a]: S1 expected verified_timer +120 PC, got status=%, pc=%', v_r1.verification_status, v_r1.credited_pc;
    END IF;

    -- Settle S2 (scheduled, 2nd session SAME DAY): MUST NOT crash with 23505; 0 extra daily PC;
    -- and if S3 is in same ISO week, Weekly Objective (+300 PC) triggers independently!
    SELECT * INTO v_r2 FROM public.rpc_settle_workout_session('10000000-0000-0000-0000-000000000002');
    IF v_r2.verification_status <> 'verified_timer' OR v_r2.credited_pc <> 0 THEN
        RAISE EXCEPTION 'FAIL [T10b]: S2 expected verified_timer +0 daily PC, got status=%, pc=%', v_r2.verification_status, v_r2.credited_pc;
    END IF;

    SELECT balance_pc INTO v_bal FROM public.user_wallets WHERE user_id = '11111111-1111-1111-1111-111111111111';
    SELECT COUNT(*) INTO v_weekly_rows FROM public.credit_ledger WHERE user_id = '11111111-1111-1111-1111-111111111111' AND source_type = 'weekly_objective';

    -- On Mondays, yesterday belongs to previous ISO week (so 1 distinct day this week -> 0 weekly bonus);
    -- on Tue-Sun, yesterday is same ISO week (2 distinct days -> +300 PC weekly bonus).
    IF EXTRACT(ISODOW FROM (NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh')::DATE) > 1 THEN
        IF v_weekly_rows <> 1 OR v_bal <> 420 THEN
            RAISE EXCEPTION 'FAIL [T10c]: Expected 1 weekly_objective & 420 PC, got weekly=%, bal=%', v_weekly_rows, v_bal;
        END IF;
    ELSE
        IF v_weekly_rows <> 0 OR v_bal <> 120 THEN
            RAISE EXCEPTION 'FAIL [T10c-Mon]: Expected 0 weekly_objective & 120 PC on Monday, got weekly=%, bal=%', v_weekly_rows, v_bal;
        END IF;
    END IF;

    RAISE NOTICE 'PASS [T10]: Multi-session same-day settlement, daily cap & independent weekly objective verified (bal=%, weekly_rows=%).', v_bal, v_weekly_rows;
END $$;

-- Switch to service_role to test internal RPC block, streak_milestone guard, ledger immutability & idempotent erasure
RESET ROLE;
SET LOCAL ROLE service_role;

DO $$
DECLARE
    v_res RECORD;
BEGIN
    -- T11: service_role CANNOT call _internal_issue_prestige_credits directly
    BEGIN
        PERFORM public._internal_issue_prestige_credits('11111111-1111-1111-1111-111111111111', 100, 'nutrition_adherence', NULL, 'Direct internal call');
        RAISE EXCEPTION 'FAIL [T11a]: service_role called _internal_issue_prestige_credits!';
    EXCEPTION WHEN insufficient_privilege THEN
        RAISE NOTICE 'PASS [T11a]: _internal_issue_prestige_credits blocked for service_role.';
    END;

    -- T11b: service_role CANNOT issue DB-owned streak_milestone via rpc_issue_prestige_credits
    BEGIN
        PERFORM public.rpc_issue_prestige_credits('11111111-1111-1111-1111-111111111111', 250, 'streak_milestone', NULL, 'Duplicate streak');
        RAISE EXCEPTION 'FAIL [T11b]: service_role issued streak_milestone directly!';
    EXCEPTION WHEN insufficient_privilege THEN
        RAISE NOTICE 'PASS [T11b]: streak_milestone blocked from external rpc_issue_prestige_credits.';
    END;

    -- T12: Dining Ledger adherence (+80 PC) & idempotency context conflict (23505)
    SELECT * INTO v_res FROM public.rpc_issue_prestige_credits(
        '11111111-1111-1111-1111-111111111111', 80, 'nutrition_adherence', NULL, 'Dining Ledger confirmed'
    );
    BEGIN
        PERFORM public.rpc_issue_prestige_credits(
            '11111111-1111-1111-1111-111111111111', 999, 'nutrition_adherence', NULL, 'Tampered amount'
        );
        RAISE EXCEPTION 'FAIL [T12]: Idempotency conflict was not raised!';
    EXCEPTION WHEN unique_violation THEN
        RAISE NOTICE 'PASS [T12]: Idempotency context conflict rejected (23505).';
    END;

    -- T13: Direct UPDATE/DELETE on credit_ledger even by service_role MUST FAIL
    BEGIN
        UPDATE public.credit_ledger SET amount_pc = 9999 WHERE user_id = '11111111-1111-1111-1111-111111111111';
        RAISE EXCEPTION 'FAIL [T13a]: service_role UPDATE on credit_ledger succeeded!';
    EXCEPTION WHEN insufficient_privilege THEN
        RAISE NOTICE 'PASS [T13a]: credit_ledger UPDATE unconditionally blocked.';
    END;

    BEGIN
        DELETE FROM public.credit_ledger WHERE user_id = '11111111-1111-1111-1111-111111111111';
        RAISE EXCEPTION 'FAIL [T13b]: Raw service_role DELETE on credit_ledger succeeded!';
    EXCEPTION WHEN insufficient_privilege THEN
        RAISE NOTICE 'PASS [T13b]: Raw credit_ledger DELETE blocked without erasure RPC.';
    END;

    -- T14: Idempotent account erasure (call twice consecutively)
    PERFORM public.rpc_erase_account_data('11111111-1111-1111-1111-111111111111');
    PERFORM public.rpc_erase_account_data('11111111-1111-1111-1111-111111111111');
    RAISE NOTICE 'PASS [T14]: rpc_erase_account_data succeeded idempotently twice.';
END $$;

ROLLBACK;
