-- ==============================================================================
-- AUREL MIGRATION 0003: ECONOMY TABLES, PRIVILEGES, RLS, TRIGGERS & BACKFILL
-- Tables: user_wallets, credit_ledger, workout_sessions
-- ZERO custom GUCs as client security boundaries: direct client writes REVOKED.
-- ==============================================================================

-- 1. USER WALLETS (The Black Card State — 1:1 with profiles)
CREATE TABLE IF NOT EXISTS public.user_wallets (
    user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    member_code TEXT NOT NULL,
    balance_pc INTEGER NOT NULL DEFAULT 0 CHECK (balance_pc >= 0),
    lifetime_earned_pc INTEGER NOT NULL DEFAULT 0 CHECK (lifetime_earned_pc >= 0),
    membership_tier TEXT NOT NULL DEFAULT 'initiate'
        CHECK (membership_tier IN ('initiate', 'patron', 'connoisseur', 'noir_reserve')),
    current_streak INTEGER NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
    best_streak INTEGER NOT NULL DEFAULT 0 CHECK (best_streak >= 0),
    streak_started_date DATE,
    last_streak_activity_date DATE,
    last_workout_reward_date DATE,
    last_nutrition_reward_date DATE,
    last_discipline_bonus_date DATE,
    last_weekly_objective_iso TEXT,
    last_monthly_body_ym TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_wallet_member_code UNIQUE (member_code)
);

-- 2. CREDIT LEDGER (Immutable Active-Account Append-Only Transaction Log)
CREATE TABLE IF NOT EXISTS public.credit_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    entry_type TEXT NOT NULL CHECK (entry_type IN ('earn', 'spend')),
    amount_pc INTEGER NOT NULL CHECK (amount_pc > 0),
    balance_after_pc INTEGER NOT NULL CHECK (balance_after_pc >= 0),
    source_type TEXT NOT NULL CHECK (source_type IN (
        'workout_settled',
        'nutrition_adherence',
        'daily_discipline',
        'streak_milestone',
        'weekly_objective',
        'body_ledger',
        'gallery_acquisition'
    )),
    reference_id UUID,
    idempotency_key TEXT NOT NULL,
    description TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_user_idempotency UNIQUE (user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_credit_ledger_user_created
    ON public.credit_ledger(user_id, created_at DESC);

-- 3. WORKOUT SESSIONS (Multi-Session Daily Logging + Session-Start Plan Snapshot)
CREATE TABLE IF NOT EXISTS public.workout_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    workout_plan_id UUID REFERENCES public.workout_plans(id) ON DELETE SET NULL,
    workout_day_id UUID REFERENCES public.workout_days(id) ON DELETE SET NULL,
    plan_days_per_week_snapshot INTEGER
        CHECK (plan_days_per_week_snapshot IS NULL OR plan_days_per_week_snapshot BETWEEN 1 AND 7),
    session_date DATE NOT NULL,
    session_label TEXT,
    completed_sets INTEGER NOT NULL DEFAULT 0 CHECK (completed_sets >= 0),
    total_sets INTEGER NOT NULL DEFAULT 0 CHECK (total_sets >= 0),
    duration_minutes INTEGER CHECK (duration_minutes IS NULL OR duration_minutes >= 0),
    is_timer_session BOOLEAN NOT NULL DEFAULT FALSE,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    settled_at TIMESTAMPTZ,
    verification_status TEXT NOT NULL DEFAULT 'self_reported'
        CHECK (verification_status IN ('self_reported', 'verified_timer')),
    reward_ledger_id UUID REFERENCES public.credit_ledger(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workout_sessions_user_date
    ON public.workout_sessions(user_id, session_date DESC);

-- 4. REVOKE ALL DIRECT CLIENT WRITE PRIVILEGES (Primary Security Boundary)
REVOKE INSERT, UPDATE, DELETE ON public.user_wallets FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.credit_ledger FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.workout_sessions FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.user_wallets TO authenticated;
GRANT SELECT ON public.credit_ledger TO authenticated;
GRANT SELECT ON public.workout_sessions TO authenticated;

-- 5. ENABLE RLS & SELECT-ONLY CLIENT POLICIES (Zero Client Write Policies)
ALTER TABLE public.user_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own wallet" ON public.user_wallets;
CREATE POLICY "Users view own wallet"
    ON public.user_wallets FOR SELECT
    TO authenticated
    USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users view own credit ledger" ON public.credit_ledger;
CREATE POLICY "Users view own credit ledger"
    ON public.credit_ledger FOR SELECT
    TO authenticated
    USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users view own workout sessions" ON public.workout_sessions;
CREATE POLICY "Users view own workout sessions"
    ON public.workout_sessions FOR SELECT
    TO authenticated
    USING ((SELECT auth.uid()) = user_id);

-- 6. CREDIT LEDGER IMMUTABILITY TRIGGER
-- Blocks all UPDATEs unconditionally; blocks all DELETEs unless invoked by
-- the privileged postgres-owned rpc_erase_account_data function.
CREATE OR REPLACE FUNCTION public.protect_credit_ledger_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        RAISE EXCEPTION 'credit_ledger_immutable'
            USING ERRCODE = '42501',
                  DETAIL = 'credit_ledger rows are strictly append-only and cannot be updated.';
    END IF;

    IF TG_OP = 'DELETE' THEN
        IF current_user <> 'postgres'
           OR current_setting('aurel.allow_account_erasure', TRUE) IS DISTINCT FROM 'true' THEN
            RAISE EXCEPTION 'credit_ledger_delete_forbidden'
                USING ERRCODE = '42501',
                      DETAIL = 'credit_ledger rows may only be deleted via privileged rpc_erase_account_data.';
        END IF;
        RETURN OLD;
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_credit_ledger_immutability ON public.credit_ledger;
CREATE TRIGGER trg_protect_credit_ledger_immutability
    BEFORE UPDATE OR DELETE ON public.credit_ledger
    FOR EACH ROW EXECUTE FUNCTION public.protect_credit_ledger_immutability();

-- 7. WORKOUT SESSION DEFENSE-IN-DEPTH TRIGGER
-- Primary boundary is REVOKE INSERT/UPDATE/DELETE + SECURITY DEFINER RPCs.
-- Trigger additionally prevents post-settlement mutation even from elevated paths.
CREATE OR REPLACE FUNCTION public.guard_workout_session_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND OLD.settled_at IS NOT NULL THEN
        -- Allow only linking reward_ledger_id once immediately after settlement inside RPC
        IF OLD.reward_ledger_id IS NULL
           AND NEW.reward_ledger_id IS NOT NULL
           AND NEW.settled_at = OLD.settled_at
           AND NEW.verification_status = OLD.verification_status
           AND NEW.duration_minutes IS NOT DISTINCT FROM OLD.duration_minutes
           AND NEW.completed_sets = OLD.completed_sets
           AND NEW.total_sets = OLD.total_sets THEN
            RETURN NEW;
        END IF;

        RAISE EXCEPTION 'workout_session_already_settled'
            USING ERRCODE = '42501',
                  DETAIL = 'Settled workout sessions are immutable.';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_workout_session_fields ON public.workout_sessions;
CREATE TRIGGER trg_guard_workout_session_fields
    BEFORE UPDATE ON public.workout_sessions
    FOR EACH ROW EXECUTE FUNCTION public.guard_workout_session_fields();

-- 8. HARDENED SIGNUP TRIGGER: Auto-create profiles + user_wallets (48-bit AUR- code)
CREATE OR REPLACE FUNCTION public.generate_aurel_member_code(p_user_id UUID)
RETURNS TEXT
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_hex TEXT := UPPER(REPLACE(p_user_id::TEXT, '-', ''));
    v_candidate TEXT := 'AUR-' || SUBSTRING(v_hex, 1, 12);
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.user_wallets WHERE member_code = v_candidate) THEN
        RETURN v_candidate;
    END IF;
    -- Deterministic extended fallback (64-bit) if a 48-bit prefix ever collided
    RETURN 'AUR-' || SUBSTRING(v_hex, 1, 16);
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
    INSERT INTO public.profiles (id, email, display_name, timezone)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
        'UTC'
    )
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO public.user_wallets (user_id, member_code)
    VALUES (NEW.id, public.generate_aurel_member_code(NEW.id))
    ON CONFLICT (user_id) DO NOTHING;

    RETURN NEW;
END;
$$;

-- 9. IDEMPOTENT BACKFILL FOR EXISTING PROFILES (0 PC — Zero Fabricated History)
INSERT INTO public.user_wallets (user_id, member_code)
SELECT p.id, public.generate_aurel_member_code(p.id)
FROM public.profiles p
ON CONFLICT (user_id) DO NOTHING;
