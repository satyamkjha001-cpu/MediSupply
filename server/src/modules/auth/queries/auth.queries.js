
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
        is_active,
        last_login_at,
        created_at,
        updated_at
    FROM users
    WHERE id = $1
    LIMIT 1
`;
