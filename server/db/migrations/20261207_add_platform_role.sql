BEGIN;

-- A buyer default prevents existing accounts from gaining elevated access.
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS platform_role TEXT NOT NULL DEFAULT 'buyer';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'users_platform_role_check'
          AND conrelid = 'users'::regclass
    ) THEN
        ALTER TABLE users
            ADD CONSTRAINT users_platform_role_check
            CHECK (platform_role IN ('buyer', 'supplier', 'admin'));
    END IF;
END
$$;

COMMIT;

-- Existing accounts default to buyer. A trusted database operator must
-- explicitly promote the initial administrator before admin-only operations
-- can be used; public registration never accepts a platform role.
