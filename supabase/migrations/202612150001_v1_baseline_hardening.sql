-- ==============================================================================
-- AUREL MIGRATION 0001: V1 BASELINE HARDENING, INDEXES & STORAGE POLICIES
-- ==============================================================================

-- 1. Pre-flight active workout_plans conflict assertion (ZERO silent deactivation)
DO $$
DECLARE
    v_conflict_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_conflict_count
    FROM (
        SELECT user_id
        FROM public.workout_plans
        WHERE is_active = TRUE
        GROUP BY user_id
        HAVING COUNT(*) > 1
    ) conflicts;

    IF v_conflict_count > 0 THEN
        RAISE EXCEPTION 'Pre-migration conflict: % user(s) have multiple active workout_plans. Resolve manually before creating idx_one_active_workout_plan.', v_conflict_count;
    END IF;
END $$;

-- 2. Enforce at most one active workout plan per user
CREATE UNIQUE INDEX IF NOT EXISTS idx_one_active_workout_plan
    ON public.workout_plans(user_id)
    WHERE is_active = TRUE;

-- 3. Add missing FK & query indexes on verified V1 columns
CREATE INDEX IF NOT EXISTS idx_workout_plans_user_id
    ON public.workout_plans(user_id);

CREATE INDEX IF NOT EXISTS idx_workout_days_plan_id
    ON public.workout_days(plan_id);

CREATE INDEX IF NOT EXISTS idx_workout_day_exercises_day_id
    ON public.workout_day_exercises(day_id);

CREATE INDEX IF NOT EXISTS idx_meal_items_daily_log_id
    ON public.meal_items(daily_log_id);

CREATE INDEX IF NOT EXISTS idx_meal_items_user_created
    ON public.meal_items(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_body_checkins_user_created
    ON public.body_checkins(user_id, created_at DESC);

-- 4. Add explicit Daily Dining Ledger check-in timestamp
ALTER TABLE public.daily_nutrition_logs
    ADD COLUMN IF NOT EXISTS checked_in_at TIMESTAMPTZ;

-- 5. Harden meal_items -> daily_nutrition_logs sync trigger for INSERT, UPDATE, and DELETE
CREATE OR REPLACE FUNCTION public.sync_daily_nutrition_totals()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE public.daily_nutrition_logs
        SET
            consumed_calories = GREATEST(0, consumed_calories + NEW.calories),
            consumed_protein_g = GREATEST(0, consumed_protein_g + NEW.protein_g),
            consumed_carbs_g = GREATEST(0, consumed_carbs_g + NEW.carbs_g),
            consumed_fat_g = GREATEST(0, consumed_fat_g + NEW.fat_g)
        WHERE id = NEW.daily_log_id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE public.daily_nutrition_logs
        SET
            consumed_calories = GREATEST(0, consumed_calories - OLD.calories),
            consumed_protein_g = GREATEST(0, consumed_protein_g - OLD.protein_g),
            consumed_carbs_g = GREATEST(0, consumed_carbs_g - OLD.carbs_g),
            consumed_fat_g = GREATEST(0, consumed_fat_g - OLD.fat_g)
        WHERE id = OLD.daily_log_id;
        RETURN OLD;
    ELSIF TG_OP = 'UPDATE' THEN
        IF OLD.daily_log_id = NEW.daily_log_id THEN
            UPDATE public.daily_nutrition_logs
            SET
                consumed_calories = GREATEST(0, consumed_calories - OLD.calories + NEW.calories),
                consumed_protein_g = GREATEST(0, consumed_protein_g - OLD.protein_g + NEW.protein_g),
                consumed_carbs_g = GREATEST(0, consumed_carbs_g - OLD.carbs_g + NEW.carbs_g),
                consumed_fat_g = GREATEST(0, consumed_fat_g - OLD.fat_g + NEW.fat_g)
            WHERE id = NEW.daily_log_id;
        ELSE
            UPDATE public.daily_nutrition_logs
            SET
                consumed_calories = GREATEST(0, consumed_calories - OLD.calories),
                consumed_protein_g = GREATEST(0, consumed_protein_g - OLD.protein_g),
                consumed_carbs_g = GREATEST(0, consumed_carbs_g - OLD.carbs_g),
                consumed_fat_g = GREATEST(0, consumed_fat_g - OLD.fat_g)
            WHERE id = OLD.daily_log_id;

            UPDATE public.daily_nutrition_logs
            SET
                consumed_calories = GREATEST(0, consumed_calories + NEW.calories),
                consumed_protein_g = GREATEST(0, consumed_protein_g + NEW.protein_g),
                consumed_carbs_g = GREATEST(0, consumed_carbs_g + NEW.carbs_g),
                consumed_fat_g = GREATEST(0, consumed_fat_g + NEW.fat_g)
            WHERE id = NEW.daily_log_id;
        END IF;
        RETURN NEW;
    END IF;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS on_meal_inserted ON public.meal_items;
DROP TRIGGER IF EXISTS on_meal_changed ON public.meal_items;
CREATE TRIGGER on_meal_changed
    AFTER INSERT OR UPDATE OR DELETE ON public.meal_items
    FOR EACH ROW EXECUTE FUNCTION public.sync_daily_nutrition_totals();

-- 6. Provision private Storage buckets & owner-scoped RLS (with pre-flight path audit)
INSERT INTO storage.buckets (id, name, public)
VALUES
    ('meal-photos', 'meal-photos', FALSE),
    ('body-vault', 'body-vault', FALSE)
ON CONFLICT (id) DO NOTHING;

DO $$
DECLARE
    v_non_conforming INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_non_conforming
    FROM storage.objects
    WHERE bucket_id IN ('meal-photos', 'body-vault')
      AND (storage.foldername(name))[1] IS DISTINCT FROM owner::TEXT;

    IF v_non_conforming > 0 THEN
        RAISE EXCEPTION 'Storage path conflict: % existing object(s) in meal-photos/body-vault do not use {owner_id}/ prefix. Reconcile paths before enforcing strict prefix RLS.', v_non_conforming;
    END IF;
END $$;

DROP POLICY IF EXISTS "AUREL private storage select" ON storage.objects;
CREATE POLICY "AUREL private storage select"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (
        bucket_id IN ('meal-photos', 'body-vault')
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT
    );

DROP POLICY IF EXISTS "AUREL private storage insert" ON storage.objects;
CREATE POLICY "AUREL private storage insert"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id IN ('meal-photos', 'body-vault')
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT
    );

DROP POLICY IF EXISTS "AUREL private storage update" ON storage.objects;
CREATE POLICY "AUREL private storage update"
    ON storage.objects FOR UPDATE
    TO authenticated
    USING (
        bucket_id IN ('meal-photos', 'body-vault')
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT
    )
    WITH CHECK (
        bucket_id IN ('meal-photos', 'body-vault')
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT
    );

DROP POLICY IF EXISTS "AUREL private storage delete" ON storage.objects;
CREATE POLICY "AUREL private storage delete"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (
        bucket_id IN ('meal-photos', 'body-vault')
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::TEXT
    );
