-- ==============================================================================
-- AUREL MIGRATION 0006: POST-LOCK clock_timestamp() HARDENING FOR CREDIT ISSUANCE
-- Stage 0B Pre-Gate for M2.2.4 (Body Ledger Monthly Rewards)
--
-- Changes vs deployed 202612150004_economy_rpcs_and_grants.sql:
--   1. Explicitly rejects NULL p_source_type (SQLSTATE 22023).
--   2. Acquires user_wallets FOR UPDATE BEFORE capturing timestamp & periods.
--   3. Captures ONE post-lock timestamp via clock_timestamp() and derives
--      v_local_now, v_local_date, v_iso_week, v_year_month from profiles.timezone.
--   4. Reuses v_now consistently for user_wallets.updated_at and
--      credit_ledger.created_at (both primary reward & 7-day streak milestone).
-- Preserves exact signature, return type, SECURITY DEFINER, search_path,
-- idempotency, period guards, tier/streak logic, and zero external grants.
-- ==============================================================================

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
    v_now TIMESTAMPTZ;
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
    IF p_source_type IS NULL OR p_source_type NOT IN (
        'workout_settled',
        'nutrition_adherence',
        'daily_discipline',
        'streak_milestone',
        'weekly_objective',
        'body_ledger'
    ) THEN
        RAISE EXCEPTION 'invalid_reward_source_type: %', p_source_type
            USING ERRCODE = '22023';
    END IF;

    -- Lock member's single wallet row FIRST to serialize all concurrent balance & period checks
    SELECT * INTO v_wallet
    FROM public.user_wallets w
    WHERE w.user_id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'wallet_not_found' USING ERRCODE = 'P0002';
    END IF;

    -- Derive account local periods strictly inside PostgreSQL (no caller-supplied dates)
    SELECT COALESCE(p.timezone, 'UTC') INTO v_tz
    FROM public.profiles p
    WHERE p.id = p_user_id;

    IF v_tz IS NULL THEN
        RAISE EXCEPTION 'profile_not_found' USING ERRCODE = 'P0002';
    END IF;

    -- Capture ONE authoritative post-lock timestamp so lock waits across calendar boundaries stay accurate
    v_now := clock_timestamp();
    v_local_now := v_now AT TIME ZONE v_tz;
    v_local_date := v_local_now::DATE;
    v_iso_week := TO_CHAR(v_local_now, 'IYYY-"W"IW');
    v_year_month := TO_CHAR(v_local_now, 'YYYY-MM');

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
        updated_at = v_now
    WHERE user_id = p_user_id;

    INSERT INTO public.credit_ledger (
        user_id,
        entry_type,
        amount_pc,
        balance_after_pc,
        source_type,
        reference_id,
        idempotency_key,
        description,
        created_at
    )
    VALUES (
        p_user_id,
        'earn',
        p_amount,
        v_new_balance,
        p_source_type,
        p_reference_id,
        v_idempotency_key,
        p_description,
        v_now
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
                updated_at = v_now
            WHERE user_id = p_user_id;

            INSERT INTO public.credit_ledger (
                user_id,
                entry_type,
                amount_pc,
                balance_after_pc,
                source_type,
                reference_id,
                idempotency_key,
                description,
                created_at
            )
            VALUES (
                p_user_id,
                'earn',
                250,
                v_new_balance,
                'streak_milestone',
                NULL,
                v_streak_bonus_key,
                v_new_streak::TEXT || '-Day Discipline Streak Milestone',
                v_now
            );
        END IF;
    END IF;

    RETURN QUERY
    SELECT v_inserted_id, p_amount, v_new_balance, v_new_tier, FALSE;
END;
$$;

REVOKE ALL ON FUNCTION public._internal_issue_prestige_credits(UUID, INTEGER, TEXT, UUID, TEXT)
    FROM PUBLIC, anon, authenticated, service_role;
