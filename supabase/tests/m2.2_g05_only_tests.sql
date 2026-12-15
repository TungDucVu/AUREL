-- ==============================================================================
-- AUREL G05-ONLY VERIFICATION TESTS (Migration 0005)
-- Extracted verbatim from m2.2_stage0_gate_tests.sql (G05-1..G05-6).
-- Runs inside BEGIN ... ROLLBACK so zero synthetic data persists.
-- ==============================================================================

BEGIN;

-- G05-1: Verify exact 4 authenticated policies on meal_items (zero legacy bypass)
DO $$
DECLARE
    v_count INTEGER;
    v_legacy INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_count
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'meal_items'
      AND roles = ARRAY['authenticated']::name[];

    SELECT COUNT(*) INTO v_legacy
    FROM pg_catalog.pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'meal_items'
      AND policyname = 'Users manage own meal items';

    IF v_count <> 4 OR v_legacy <> 0 THEN
        RAISE EXCEPTION 'G05-1 FAILED: authenticated_policy_count=%, legacy_count=%', v_count, v_legacy;
    END IF;
    RAISE NOTICE 'PASS [G05-1]: meal_items has exact 4 authenticated policies and 0 legacy bypass policies.';
END $$;

-- G05-2: Verify handle_new_user() EXECUTE revoked from PUBLIC, anon, authenticated
DO $$
DECLARE
    v_bad_grants INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_bad_grants
    FROM information_schema.routine_privileges
    WHERE routine_schema = 'public'
      AND routine_name = 'handle_new_user'
      AND grantee IN ('PUBLIC', 'anon', 'authenticated');

    IF v_bad_grants <> 0 THEN
        RAISE EXCEPTION 'G05-2 FAILED: handle_new_user still has % public/anon/authenticated grant(s)', v_bad_grants;
    END IF;
    RAISE NOTICE 'PASS [G05-2]: handle_new_user() EXECUTE revoked from PUBLIC, anon, and authenticated.';
END $$;

-- G05-3..G05-6: Complete Owner CRUD + Sync + Cross-User Isolation + Malformed Row
DO $$
DECLARE
    v_user_a UUID := '11111111-aaaa-4aaa-8aaa-111111111111';
    v_user_b UUID := '22222222-bbbb-4bbb-8bbb-222222222222';
    v_log_a UUID;
    v_log_b UUID;
    v_meal_a UUID;
    v_meal_a2 UUID;
    v_malformed_id UUID;
    v_sel_cal INTEGER;
    v_del_rows INTEGER;
    v_log_totals RECORD;
    v_visible_count INTEGER;
    v_deleted_count INTEGER;
    v_b_calories INTEGER;
    v_blocked BOOLEAN;
BEGIN
    INSERT INTO auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_user_meta_data)
    VALUES
        (v_user_a, 'authenticated', 'authenticated', 'g05_a@aurel.test', 'x', NOW(), NOW(), NOW(), '{"full_name":"G05 A"}'::jsonb),
        (v_user_b, 'authenticated', 'authenticated', 'g05_b@aurel.test', 'x', NOW(), NOW(), NOW(), '{"full_name":"G05 B"}'::jsonb);

    INSERT INTO public.daily_nutrition_logs (user_id, log_date) VALUES (v_user_a, CURRENT_DATE) RETURNING id INTO v_log_a;
    INSERT INTO public.daily_nutrition_logs (user_id, log_date) VALUES (v_user_b, CURRENT_DATE) RETURNING id INTO v_log_b;

    INSERT INTO public.meal_items (daily_log_id, user_id, dish_name, calories) VALUES (v_log_b, v_user_b, 'B Valid Meal', 500);
    INSERT INTO public.meal_items (daily_log_id, user_id, dish_name, calories) VALUES (v_log_b, v_user_a, 'Malformed Legacy Row', 300) RETURNING id INTO v_malformed_id;

    PERFORM set_config('role', 'authenticated', TRUE);
    PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a::text, 'role', 'authenticated')::text, TRUE);

    -- G05-3a: Owner INSERT + consumed_* sync
    INSERT INTO public.meal_items (daily_log_id, user_id, dish_name, calories, protein_g, carbs_g, fat_g)
    VALUES (v_log_a, v_user_a, 'A Valid Meal', 400, 30, 40, 12)
    RETURNING id INTO v_meal_a;

    SELECT consumed_calories, consumed_protein_g, consumed_carbs_g, consumed_fat_g
    INTO v_log_totals FROM public.daily_nutrition_logs WHERE id = v_log_a;
    IF v_log_totals.consumed_calories <> 400 OR v_log_totals.consumed_protein_g <> 30
       OR v_log_totals.consumed_carbs_g <> 40 OR v_log_totals.consumed_fat_g <> 12 THEN
        RAISE EXCEPTION 'G05-3a FAILED: post-INSERT totals mismatch: %', v_log_totals;
    END IF;

    -- G05-3b: Owner SELECT
    SELECT calories INTO v_sel_cal FROM public.meal_items WHERE id = v_meal_a;
    IF v_sel_cal IS DISTINCT FROM 400 THEN
        RAISE EXCEPTION 'G05-3b FAILED: Owner SELECT returned % (expected 400)', v_sel_cal;
    END IF;

    -- G05-3c: Owner UPDATE + consumed_* sync
    UPDATE public.meal_items
    SET dish_name = 'A Valid Meal Updated', calories = 550, protein_g = 42, carbs_g = 50, fat_g = 18
    WHERE id = v_meal_a;

    SELECT consumed_calories, consumed_protein_g, consumed_carbs_g, consumed_fat_g
    INTO v_log_totals FROM public.daily_nutrition_logs WHERE id = v_log_a;
    IF v_log_totals.consumed_calories <> 550 OR v_log_totals.consumed_protein_g <> 42
       OR v_log_totals.consumed_carbs_g <> 50 OR v_log_totals.consumed_fat_g <> 18 THEN
        RAISE EXCEPTION 'G05-3c FAILED: post-UPDATE totals mismatch: %', v_log_totals;
    END IF;

    -- G05-3d: Owner DELETE + consumed_* sync
    DELETE FROM public.meal_items WHERE id = v_meal_a;
    GET DIAGNOSTICS v_del_rows = ROW_COUNT;
    IF v_del_rows <> 1 THEN
        RAISE EXCEPTION 'G05-3d FAILED: Owner DELETE affected % rows (expected 1)', v_del_rows;
    END IF;

    SELECT consumed_calories, consumed_protein_g, consumed_carbs_g, consumed_fat_g
    INTO v_log_totals FROM public.daily_nutrition_logs WHERE id = v_log_a;
    IF v_log_totals.consumed_calories <> 0 OR v_log_totals.consumed_protein_g <> 0
       OR v_log_totals.consumed_carbs_g <> 0 OR v_log_totals.consumed_fat_g <> 0 THEN
        RAISE EXCEPTION 'G05-3d FAILED: post-DELETE totals mismatch: %', v_log_totals;
    END IF;

    RAISE NOTICE 'PASS [G05-3]: Owner SELECT, INSERT, UPDATE, and DELETE succeeded with exact consumed_calories/protein/carbs/fat sync (400 -> 550 -> 0).';

    -- G05-4: Cross-user INSERT blocked (42501)
    v_blocked := FALSE;
    BEGIN
        INSERT INTO public.meal_items (daily_log_id, user_id, dish_name, calories)
        VALUES (v_log_b, v_user_a, 'Spoofed Meal', 250);
    EXCEPTION WHEN insufficient_privilege THEN
        v_blocked := TRUE;
    END;
    IF NOT v_blocked THEN
        RAISE EXCEPTION 'G05-4 FAILED: Member A inserted into Member B daily_log_id!';
    END IF;

    -- G05-5: Cross-user UPDATE re-parenting blocked (42501)
    INSERT INTO public.meal_items (daily_log_id, user_id, dish_name, calories)
    VALUES (v_log_a, v_user_a, 'A Re-Parent Target', 200)
    RETURNING id INTO v_meal_a2;

    v_blocked := FALSE;
    BEGIN
        UPDATE public.meal_items SET daily_log_id = v_log_b WHERE id = v_meal_a2;
    EXCEPTION WHEN insufficient_privilege THEN
        v_blocked := TRUE;
    END;
    IF NOT v_blocked THEN
        RAISE EXCEPTION 'G05-5 FAILED: Member A re-parented meal to Member B daily_log_id!';
    END IF;

    -- G05-6: Malformed legacy row SELECT & DELETE blocked (0 rows; Member B totals untouched)
    SELECT COUNT(*) INTO v_visible_count FROM public.meal_items WHERE id = v_malformed_id;
    DELETE FROM public.meal_items WHERE id = v_malformed_id;
    GET DIAGNOSTICS v_deleted_count = ROW_COUNT;

    IF v_visible_count <> 0 OR v_deleted_count <> 0 THEN
        RAISE EXCEPTION 'G05-6 FAILED: Member A saw (%) or deleted (%) malformed row attached to Member B log!', v_visible_count, v_deleted_count;
    END IF;

    RESET ROLE;
    SELECT consumed_calories INTO v_b_calories FROM public.daily_nutrition_logs WHERE id = v_log_b;
    IF v_b_calories <> 800 THEN
        RAISE EXCEPTION 'G05-6 FAILED: Member B consumed_calories changed to % (expected 800)', v_b_calories;
    END IF;

    RAISE NOTICE 'PASS [G05-4..6]: Cross-user INSERT and UPDATE re-parenting blocked (42501); malformed legacy SELECT (0 rows) and DELETE (0 rows) blocked with Member B totals unchanged (800).';
END $$;

ROLLBACK;
