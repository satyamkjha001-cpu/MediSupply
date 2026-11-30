
import dbPool from '../../config/database.js';

const USER_COLUMNS = `
    id,
    first_name,
    last_name,
    email,
    phone,
    email_verified_at,
    is_active,
    last_login_at,
    created_at,
    updated_at
`;

const SORT_FIELDS = {
    id: 'id',
    first_name: 'first_name',
    last_name: 'last_name',
    email: 'email',
    is_active: 'is_active',
    created_at: 'created_at',
    updated_at: 'updated_at'
};

const createError = (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const validateId = (id) => {
    const parsedId = Number(id);

    if (!Number.isSafeInteger(parsedId) || parsedId <= 0) {
        throw createError('Invalid user ID', 400);
    }

    return parsedId;
};

const buildUserFilters = ({ search, is_active }) => {
    const conditions = [];
    const values = [];

    if (search) {
        values.push(`%${search}%`);
        conditions.push(`
            (
                first_name ILIKE $${values.length}
                OR last_name ILIKE $${values.length}
                OR email ILIKE $${values.length}
                OR phone ILIKE $${values.length}
            )
        `);
    }

    if (typeof is_active === 'boolean') {
        values.push(is_active);
        conditions.push(`is_active = $${values.length}`);
    }

    return {
        whereClause: conditions.length
            ? `WHERE ${conditions.join(' AND ')}`
            : '',
        values
    };
};

// Get users with pagination, search, filtering and sorting.
export const getUsersService = async ({
    page = 1,
    limit = 10,
    search,
    is_active,
    sortBy = 'created_at',
    order = 'DESC'
} = {}) => {
    const safeSortField = SORT_FIELDS[sortBy];

    if (!safeSortField) {
        throw createError('Invalid sorting field', 400);
    }

    const safeOrder = order.toUpperCase();

    if (!['ASC', 'DESC'].includes(safeOrder)) {
        throw createError('Invalid sorting order', 400);
    }

    const safePage = Number(page);
    const safeLimit = Number(limit);

    if (
        !Number.isSafeInteger(safePage) ||
        safePage < 1 ||
        !Number.isSafeInteger(safeLimit) ||
        safeLimit < 1 ||
        safeLimit > 100
    ) {
        throw createError('Invalid pagination parameters', 400);
    }

    const offset = (safePage - 1) * safeLimit;

    const { whereClause, values } = buildUserFilters({
        search,
        is_active
    });

    const countQuery = `
        SELECT COUNT(*)::int AS total
        FROM users
        ${whereClause}
    `;

    const usersQuery = `
        SELECT ${USER_COLUMNS}
        FROM users
        ${whereClause}
        ORDER BY ${safeSortField} ${safeOrder}
        LIMIT $${values.length + 1}
        OFFSET $${values.length + 2}
    `;

    const [usersResult, countResult] = await Promise.all([
        dbPool.query(usersQuery, [...values, safeLimit, offset]),
        dbPool.query(countQuery, values)
    ]);

    const total = countResult.rows[0].total;

    return {
        users: usersResult.rows,
        pagination: {
            page: safePage,
            limit: safeLimit,
            total,
            totalPages: Math.ceil(total / safeLimit)
        }
    };
};

// Get a user by ID.
export const getUserByIdService = async (id) => {
    const userId = validateId(id);

    const result = await dbPool.query(
        `SELECT ${USER_COLUMNS} FROM users WHERE id = $1`,
        [userId]
    );

    if (result.rows.length === 0) {
        throw createError('User not found', 404);
    }

    return result.rows[0];
};

// Update basic user profile information.
export const updateUserService = async (id, data) => {
    const userId = validateId(id);

    const allowedFields = ['first_name', 'last_name', 'phone'];

    const updates = Object.entries(data).filter(
        ([field, value]) =>
            allowedFields.includes(field) && value !== undefined
    );

    if (updates.length === 0) {
        throw createError('No valid fields provided for update', 400);
    }

    const values = updates.map(([, value]) => value);

    const setClause = updates
        .map(([field], index) => `${field} = $${index + 1}`)
        .join(', ');

    values.push(userId);

    const result = await dbPool.query(
        `
            UPDATE users
            SET ${setClause},
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $${values.length}
            RETURNING ${USER_COLUMNS}
        `,
        values
    );

    if (result.rows.length === 0) {
        throw createError('User not found', 404);
    }

    return result.rows[0];
};

// Soft-delete: deactivate the account instead of removing its history.
export const deactivateUserService = async (id) => {
    const userId = validateId(id);

    const result = await dbPool.query(
        `
            UPDATE users
            SET is_active = FALSE,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $1
              AND is_active = TRUE
            RETURNING ${USER_COLUMNS}
        `,
        [userId]
    );

    if (result.rows.length === 0) {
        throw createError('User not found or already inactive', 404);
    }

    return result.rows[0];
};

// Get total user count.
export const getUsersCountService = async ({ is_active } = {}) => {
    const { whereClause, values } = buildUserFilters({ is_active });

    const result = await dbPool.query(
        `
            SELECT COUNT(*)::int AS total
            FROM users
            ${whereClause}
        `,
        values
    );

    return result.rows[0].total;
};
