BEGIN;

-- Lets a password reset end sessions that were signed in before it.
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;

-- Single-use email links. Only a SHA-256 hash is stored, so reading this table
-- does not reveal a usable link. One live token per user and purpose.
CREATE TABLE IF NOT EXISTS user_tokens (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    purpose TEXT NOT NULL,
    token_hash TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT user_tokens_purpose_check
        CHECK (purpose IN ('email_verification', 'password_reset')),
    CONSTRAINT user_tokens_user_id_purpose_key UNIQUE (user_id, purpose),
    CONSTRAINT user_tokens_token_hash_key UNIQUE (token_hash)
);

COMMIT;
