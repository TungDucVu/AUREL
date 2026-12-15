-- ==============================================================================
-- AUREL MIGRATION 0002: PROFILES TIMEZONE & DATABASE-ENFORCED COOLDOWN GUARD
-- ==============================================================================

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'UTC',
    ADD COLUMN IF NOT EXISTS timezone_updated_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.enforce_profile_timezone_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
    -- Prevent direct client manipulation of timezone_updated_at
    IF NEW.timezone_updated_at IS DISTINCT FROM OLD.timezone_updated_at THEN
        RAISE EXCEPTION 'timezone_updated_at_immutable'
            USING ERRCODE = '42501',
                  DETAIL = 'timezone_updated_at is managed exclusively by the database trigger.';
    END IF;

    IF NEW.timezone IS DISTINCT FROM OLD.timezone THEN
        -- Validate against PostgreSQL IANA timezone registry
        IF NEW.timezone IS NULL OR NOT EXISTS (
            SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = NEW.timezone
        ) THEN
            RAISE EXCEPTION 'invalid_timezone: %', COALESCE(NEW.timezone, 'NULL')
                USING ERRCODE = '22023';
        END IF;

        -- Enforce 7-day cooldown once a timezone has been explicitly set
        IF OLD.timezone_updated_at IS NOT NULL
           AND OLD.timezone_updated_at > NOW() - INTERVAL '7 days' THEN
            RAISE EXCEPTION 'timezone_change_cooldown_active'
                USING ERRCODE = 'P0001',
                      DETAIL = 'Account timezone can only be updated once every 7 days.';
        END IF;

        NEW.timezone_updated_at := NOW();
    END IF;

    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_profile_timezone_guard ON public.profiles;
CREATE TRIGGER trg_enforce_profile_timezone_guard
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.enforce_profile_timezone_guard();
