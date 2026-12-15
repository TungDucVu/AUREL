-- ==============================================================================
-- AUREL MIGRATION 0005: MEAL_ITEMS DUAL-OWNERSHIP RLS HARDENING
-- Stage 0 Pre-Gate for M2.2.4 (Dining Ledger)
--
-- Transaction & Lock Safety:
--   * Wrapped in a single DO $$ ... END $$; block so PostgreSQL ALWAYS executes
--     locking, preflight, policy replacement, and privilege revocation inside
--     ONE atomic transaction — both under `supabase db push` (no nested
--     BEGIN/COMMIT hazard) and under standalone `psql` autocommit execution.
--   * Acquires locks BEFORE preflight and holds them until transaction COMMIT:
--       1. LOCK TABLE public.meal_items IN ACCESS EXCLUSIVE MODE
--          (temporarily blocks all concurrent reads & writes on meal_items
--          for the sub-second migration window; avoids SHARE -> ACCESS EXCLUSIVE
--          lock upgrades during DROP/CREATE POLICY)
--       2. LOCK TABLE public.daily_nutrition_logs IN SHARE ROW EXCLUSIVE MODE
--          (blocks concurrent writes/deletes on daily_nutrition_logs while
--          allowing concurrent SELECTs)
--   * Lock order (meal_items -> daily_nutrition_logs) matches normal meal DML
--     + AFTER trigger `on_meal_changed` lock order, preventing deadlocks with
--     normal meal writes.
-- ==============================================================================

DO $$
DECLARE
    v_null_log_count INTEGER;
    v_missing_parent_count INTEGER;
    v_owner_mismatch_count INTEGER;
    v_total_malformed INTEGER;
    v_malformed_ids UUID[];
BEGIN
    -- 1. Acquire locks BEFORE preflight (held until migration transaction commits)
    LOCK TABLE public.meal_items IN ACCESS EXCLUSIVE MODE;
    LOCK TABLE public.daily_nutrition_logs IN SHARE ROW EXCLUSIVE MODE;

    -- 2. Fail-fast LEFT JOIN preflight guard (does NOT delete, reassign, or repair)
    SELECT
        COUNT(*) FILTER (WHERE m.daily_log_id IS NULL),
        COUNT(*) FILTER (WHERE m.daily_log_id IS NOT NULL AND d.id IS NULL),
        COUNT(*) FILTER (WHERE d.id IS NOT NULL AND m.user_id IS DISTINCT FROM d.user_id),
        COUNT(*) FILTER (
            WHERE m.daily_log_id IS NULL
               OR d.id IS NULL
               OR m.user_id IS DISTINCT FROM d.user_id
        ),
        COALESCE(
            ARRAY_AGG(m.id ORDER BY m.created_at) FILTER (
                WHERE m.daily_log_id IS NULL
                   OR d.id IS NULL
                   OR m.user_id IS DISTINCT FROM d.user_id
            ),
            '{}'
        )
    INTO
        v_null_log_count,
        v_missing_parent_count,
        v_owner_mismatch_count,
        v_total_malformed,
        v_malformed_ids
    FROM public.meal_items m
    LEFT JOIN public.daily_nutrition_logs d ON d.id = m.daily_log_id;

    IF v_total_malformed > 0 THEN
        RAISE EXCEPTION
            'Pre-migration conflict: % malformed meal_items row(s) detected (null_daily_log_id=%, missing_parent_log=%, owner_mismatch=%, IDs=%). Remediate manually before applying migration 0005.',
            v_total_malformed,
            v_null_log_count,
            v_missing_parent_count,
            v_owner_mismatch_count,
            v_malformed_ids;
    END IF;

    -- 3. Replace broad V1 FOR ALL policy with four explicit dual-ownership policies
    DROP POLICY IF EXISTS "Users manage own meal items" ON public.meal_items;
    DROP POLICY IF EXISTS "Users select own meal items in own daily log" ON public.meal_items;
    DROP POLICY IF EXISTS "Users insert own meal items into own daily log" ON public.meal_items;
    DROP POLICY IF EXISTS "Users update own meal items within own daily log" ON public.meal_items;
    DROP POLICY IF EXISTS "Users delete own meal items in own daily log" ON public.meal_items;

    CREATE POLICY "Users select own meal items in own daily log"
        ON public.meal_items FOR SELECT
        TO authenticated
        USING (
            (SELECT auth.uid()) = user_id
            AND EXISTS (
                SELECT 1
                FROM public.daily_nutrition_logs d
                WHERE d.id = meal_items.daily_log_id
                  AND d.user_id = (SELECT auth.uid())
            )
        );

    CREATE POLICY "Users insert own meal items into own daily log"
        ON public.meal_items FOR INSERT
        TO authenticated
        WITH CHECK (
            (SELECT auth.uid()) = user_id
            AND EXISTS (
                SELECT 1
                FROM public.daily_nutrition_logs d
                WHERE d.id = meal_items.daily_log_id
                  AND d.user_id = (SELECT auth.uid())
            )
        );

    CREATE POLICY "Users update own meal items within own daily log"
        ON public.meal_items FOR UPDATE
        TO authenticated
        USING (
            (SELECT auth.uid()) = user_id
            AND EXISTS (
                SELECT 1
                FROM public.daily_nutrition_logs d
                WHERE d.id = meal_items.daily_log_id
                  AND d.user_id = (SELECT auth.uid())
            )
        )
        WITH CHECK (
            (SELECT auth.uid()) = user_id
            AND EXISTS (
                SELECT 1
                FROM public.daily_nutrition_logs d
                WHERE d.id = meal_items.daily_log_id
                  AND d.user_id = (SELECT auth.uid())
            )
        );

    CREATE POLICY "Users delete own meal items in own daily log"
        ON public.meal_items FOR DELETE
        TO authenticated
        USING (
            (SELECT auth.uid()) = user_id
            AND EXISTS (
                SELECT 1
                FROM public.daily_nutrition_logs d
                WHERE d.id = meal_items.daily_log_id
                  AND d.user_id = (SELECT auth.uid())
            )
        );

    -- 4. Revoke default PUBLIC, anon, and authenticated EXECUTE on trigger function handle_new_user()
    REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
END $$;
