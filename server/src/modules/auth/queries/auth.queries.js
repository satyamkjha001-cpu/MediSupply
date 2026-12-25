
export const insertUserQuery = `
            INSERT INTO users (
                first_name,
                last_name,
                email,
                password_hash,
                phone
            )
            VALUES ($1, $2, $3, $4, $5)
            RETURNING
                id,
                first_name,
                last_name,
                email,
                phone,
                platform_role,
                email_verified_at,
                is_active,
                last_login_at,
                created_at,
                updated_at
        `;

 
// Find user by email 

export const findUserByEmailQuery = `
    SELECT
        id,
        first_name,
        last_name,
        email,
        password_hash,
        platform_role,
        is_active,
        email_verified_at
    FROM users
    WHERE email = $1
    LIMIT 1
`;

export const updateLastLoginQuery = `
    UPDATE users
    SET last_login_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = $1
`;



export const checkPhoneNumberExist = `
    SELECT EXISTS (
        SELECT 1
        FROM users
        WHERE phone = $1
    ) AS exists;
`;

// find user by ID 

export const findUserByIdQuery = `
    SELECT
        id,
        first_name,
        last_name,
        email,
        phone,
        platform_role,
        email_verified_at,
        password_changed_at,
        is_active,
        last_login_at,
        created_at,
        updated_at
    FROM users
    WHERE id = $1
    LIMIT 1
`;

// One live token per user and purpose. A new request replaces the old one, but
// not within a minute of it, so the endpoint cannot be used to flood an inbox.
export const issueUserTokenQuery = `
    INSERT INTO user_tokens (user_id, purpose, token_hash, expires_at)
    VALUES ($1, $2, $3, CURRENT_TIMESTAMP + make_interval(mins => $4))
    ON CONFLICT (user_id, purpose) DO UPDATE
    SET token_hash = EXCLUDED.token_hash,
        expires_at = EXCLUDED.expires_at,
        created_at = CURRENT_TIMESTAMP
    WHERE user_tokens.created_at < CURRENT_TIMESTAMP - INTERVAL '1 minute'
    RETURNING id
`;

export const consumeUserTokenQuery = `
    DELETE FROM user_tokens
    WHERE token_hash = $1
      AND purpose = $2
      AND expires_at > CURRENT_TIMESTAMP
    RETURNING user_id
`;

export const deleteUserTokensQuery = `
    DELETE FROM user_tokens
    WHERE user_id = $1
`;

export const markEmailVerifiedQuery = `
    UPDATE users
    SET email_verified_at = COALESCE(email_verified_at, CURRENT_TIMESTAMP),
        updated_at = CURRENT_TIMESTAMP
    WHERE id = $1
      AND is_active = true
`;

export const resetPasswordQuery = `
    UPDATE users
    SET password_hash = $2,
        password_changed_at = $3,
        email_verified_at = COALESCE(email_verified_at, CURRENT_TIMESTAMP),
        updated_at = CURRENT_TIMESTAMP
    WHERE id = $1
      AND is_active = true
    RETURNING email
`;
