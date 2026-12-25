BEGIN;

-- Attempt counters for sign-in and emailed links. Kept in PostgreSQL so limits
-- survive restarts and are shared by every API process. Keys are hashed, so no
-- IP address or email address is stored. Expired rows are removed by the API.
CREATE TABLE IF NOT EXISTS rate_limits (
    key_hash TEXT PRIMARY KEY,
    attempts INTEGER NOT NULL,
    resets_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS rate_limits_resets_at_idx ON rate_limits (resets_at);

COMMIT;
