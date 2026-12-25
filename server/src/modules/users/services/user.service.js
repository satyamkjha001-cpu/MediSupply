import dbPool from '../../../config/database.js';
import AppError from '../../../utils/app-error.js';
import { HTTP_STATUS } from '../../../utils/constants.js';

import env  from '../../../config/env.js';
import { signAccessToken } from '../../../utils/jwt.js';
import { findUserByEmailQuery, updateLastLoginQuery } from '../../auth/queries/auth.queries.js';
import { verifyPassword } from '../../../utils/password.js';

// Only expose fields that belong in the Users API.
// password_hash must remain private to the Auth module.
const USER_COLUMNS = `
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

const SORT_FIELDS = {
    id: 'id',
    first_name: 'first_name',
    last_name: 'last_name',
    email: 'email',
    is_active: 'is_active',
    created_at: 'created_at',
    updated_at: 'updated_at'
};

const UPDATE_FIELDS = [
    'first_name',
    'last_name',
    'phone'
];

const MAX_BIGINT = 9223372036854775807n;
const MAX_LIMIT = 100;
const MAX_SEARCH_LENGTH = 150;
const MAX_SAFE_INTEGER = Number.MAX_SAFE_INTEGER;
const PHONE_REGEX = /^\+?[1-9]\d{7,14}$/;

const badRequest = (message, code) => new AppError(message, HTTP_STATUS.BAD_REQUEST, code);

const notFound = (message, code = 'USER_NOT_FOUND') => new AppError(message, HTTP_STATUS.NOT_FOUND, code);

const isPlainObject = (value) =>
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    (
        Object.getPrototypeOf(value) === Object.prototype ||
        Object.getPrototypeOf(value) === null
    );

// Keep BIGINT IDs as strings.
// JavaScript Number cannot safely represent every PostgreSQL BIGINT.
const parseUserId = (id) => {
    const value = String(id);

    if (!/^[1-9]\d*$/.test(value)) {
        throw badRequest('Invalid user ID.', 'INVALID_USER_ID');
    }

    if (BigInt(value) > MAX_BIGINT) {
        throw badRequest(
            'User ID exceeds the PostgreSQL BIGINT limit.',
            'INVALID_USER_ID'
        );
    }

    return value;
};

const parsePositiveInteger = (value, field, maximum = MAX_SAFE_INTEGER) => {
    const text = typeof value === 'number' ? String(value) : value;

    if (
        (typeof text !== 'string' && typeof text !== 'number') ||
        !/^[1-9]\d*$/.test(String(text))
    ) {
        throw badRequest(
            `${field} must be a positive integer.`,
            `INVALID_${field.toUpperCase()}`
        );
    }

    const parsed = Number(text);

    if (!Number.isSafeInteger(parsed) || parsed > maximum) {
        throw badRequest(
            `${field} exceeds the supported range.`,
            `INVALID_${field.toUpperCase()}`
        );
    }

    return parsed;
};

const validatePagination = (page = 1, limit = 10) => {
    const safePage = parsePositiveInteger(page, 'page');
    const safeLimit = parsePositiveInteger(limit, 'limit', MAX_LIMIT);

    const offset = (safePage - 1) * safeLimit;

    if (!Number.isSafeInteger(offset)) {
        throw badRequest(
            'Pagination offset exceeds the supported range.',
            'INVALID_OFFSET'
        );
    }

    return {
        page: safePage,
        limit: safeLimit,
        offset
    };
};

const validateSort = (sortBy = 'created_at', order = 'DESC') => {
    if (
        typeof sortBy !== 'string' ||
        !Object.hasOwn(SORT_FIELDS, sortBy)
    ) {
        throw badRequest('Invalid sorting field.', 'INVALID_SORT_FIELD');
    }

    if (typeof order !== 'string') {
        throw badRequest(
            'Sort order must be ASC or DESC.',
            'INVALID_SORT_ORDER'
        );
    }

    const safeOrder = order.toUpperCase();

    if (!['ASC', 'DESC'].includes(safeOrder)) {
        throw badRequest(
            'Sort order must be ASC or DESC.',
            'INVALID_SORT_ORDER'
        );
    }

    return {
        field: SORT_FIELDS[sortBy],
        order: safeOrder
    };
};

// Treat %, _ and ! as literal search characters rather than SQL wildcards.
const escapeLike = (value) => `%${value.trim().replace(/[!%_]/g, '!$&')}%`;

const buildUserFilters = ({ search, is_active }) => {
    const conditions = [];
    const values = [];

    if (search !== undefined) {
        if (
            typeof search !== 'string' ||
            !search.trim() ||
            search.trim().length > MAX_SEARCH_LENGTH
        ) {
            throw badRequest(
                'Search must contain between 1 and 150 characters.',
                'INVALID_SEARCH'
            );
        }

        values.push(escapeLike(search));

        conditions.push(`
            (
                first_name ILIKE $${values.length} ESCAPE '!'
                OR last_name ILIKE $${values.length} ESCAPE '!'
                OR email ILIKE $${values.length} ESCAPE '!'
                OR phone ILIKE $${values.length} ESCAPE '!'
            )
        `);
    }

    if (is_active !== undefined) {
        if (typeof is_active !== 'boolean') {
            throw badRequest(
                'is_active must be a boolean.',
                'INVALID_IS_ACTIVE'
            );
        }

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

// PostgreSQL COUNT(*) is returned as a string by node-postgres.
// Preserve precision instead of blindly converting potentially large counts.
const formatCount = (value) => {
    const count = BigInt(value);

    return count <= BigInt(MAX_SAFE_INTEGER)
        ? Number(count)
        : count.toString();
};

const calculateTotalPages = (total, limit) => {
    const count = BigInt(total);
    const pages = (count + BigInt(limit) - 1n) / BigInt(limit);

    return pages <= BigInt(MAX_SAFE_INTEGER)
        ? Number(pages)
        : pages.toString();
};

// GET users with pagination, search, filtering and sorting.
export const getUsersService = async ({
    page = 1,
    limit = 10,
    search,
    is_active,
    sortBy = 'created_at',
    order = 'DESC'
} = {}) => {
    const { page: safePage, limit: safeLimit, offset } =
        validatePagination(page, limit);

    const { field, order: safeOrder } = validateSort(sortBy, order);

    const { whereClause, values } = buildUserFilters({
        search,
        is_active
    });

    const orderClause = field === 'id'
        ? `id ${safeOrder}`
        : `${field} ${safeOrder}, id ASC`;

    const usersQuery = `
        SELECT ${USER_COLUMNS}
        FROM users
        ${whereClause}
        ORDER BY ${orderClause}
        LIMIT $${values.length + 1}
        OFFSET $${values.length + 2}
    `;

    const countQuery = `
        SELECT COUNT(*) AS total
        FROM users
        ${whereClause}
    `;

    const [usersResult, countResult] = await Promise.all([
        dbPool.query(usersQuery, [...values, safeLimit, offset]),
        dbPool.query(countQuery, values)
    ]);

    const total = formatCount(countResult.rows[0].total);

    return {
        users: usersResult.rows,
        pagination: {
            page: safePage,
            limit: safeLimit,
            total,
            totalPages: calculateTotalPages(
                countResult.rows[0].total,
                safeLimit
            )
        }
    };
};

// GET user by ID.
export const getUserByIdService = async (id) => {
    const userId = parseUserId(id);

    const result = await dbPool.query(
        `
            SELECT ${USER_COLUMNS}
            FROM users
            WHERE id = $1
        `,
        [userId]
    );

    if (result.rowCount === 0) {
        throw notFound(
            `User with ID ${userId} not found.`
        );
    }

    return result.rows[0];
};

// UPDATE basic user profile information.
export const updateUserService = async (id, data) => {
    const userId = parseUserId(id);

    if (!isPlainObject(data)) {
        throw badRequest(
            'Request body must be a plain object.',
            'INVALID_REQUEST_BODY'
        );
    }

    const fields = Object.keys(data);

    if (fields.length === 0) {
        throw badRequest(
            'Request body cannot be empty.',
            'EMPTY_UPDATE'
        );
    }

    const unknownFields = fields.filter(
        field => !UPDATE_FIELDS.includes(field)
    );

    if (unknownFields.length > 0) {
        throw badRequest(
            `Fields cannot be updated: ${unknownFields.join(', ')}.`,
            'UNKNOWN_USER_FIELD'
        );
    }

    const updates = {};

    if (data.first_name !== undefined) {
        if (
            typeof data.first_name !== 'string' ||
            !data.first_name.trim() ||
            data.first_name.trim().length > 100
        ) {
            throw badRequest(
                'First name must contain between 1 and 100 characters.',
                'INVALID_FIRST_NAME'
            );
        }

        updates.first_name = data.first_name.trim();
    }

    if (data.last_name !== undefined) {
        if (
            typeof data.last_name !== 'string' ||
            !data.last_name.trim() ||
            data.last_name.trim().length > 100
        ) {
            throw badRequest(
                'Last name must contain between 1 and 100 characters.',
                'INVALID_LAST_NAME'
            );
        }

        updates.last_name = data.last_name.trim();
    }

    if (data.phone !== undefined) {
        if (
            data.phone !== null &&
            (
                typeof data.phone !== 'string' ||
                data.phone.length > 20 ||
                !PHONE_REGEX.test(data.phone)
            )
        ) {
            throw badRequest(
                'Phone must be a valid international phone number or null.',
                'INVALID_PHONE'
            );
        }

        updates.phone = data.phone;
    }

    const updateEntries = Object.entries(updates);

    if (updateEntries.length === 0) {
        throw badRequest(
            'No valid fields provided for update.',
            'NO_VALID_FIELDS'
        );
    }

    const values = updateEntries.map(([, value]) => value);

    const setClauses = updateEntries.map(
        ([field], index) => `${field} = $${index + 1}`
    );

    values.push(userId);

    const result = await dbPool.query(
        `
            UPDATE users
            SET ${setClauses.join(', ')},
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $${values.length}
            RETURNING ${USER_COLUMNS}
        `,
        values
    );

    if (result.rowCount === 0) {
        throw notFound(
            `User with ID ${userId} not found.`
        );
    }

    return result.rows[0];
};

// DEACTIVATE user without deleting account history.
export const deactivateUserService = async (id) => {
    const userId = parseUserId(id);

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

    if (result.rowCount === 0) {
        throw notFound(
            'User not found or already inactive.',
            'USER_NOT_FOUND_OR_INACTIVE'
        );
    }

    return result.rows[0];
};

// GET total user count, optionally filtered by active status.
export const getUsersCountService = async ({ is_active } = {}) => {
    if (!isPlainObject({ is_active })) {
        throw badRequest('Invalid count options.', 'INVALID_OPTIONS');
    }

    const { whereClause, values } = buildUserFilters({ is_active });

    const result = await dbPool.query(
        `
            SELECT COUNT(*) AS total
            FROM users
            ${whereClause}
        `,
        values
    );

    return formatCount(result.rows[0].total);
};

export const updateUserPlatformRoleService = async (id, platformRole) => {
    const userId = parseUserId(id);
    if (!['buyer', 'supplier', 'admin'].includes(platformRole)) {
        throw badRequest('Unsupported platform role.', 'INVALID_PLATFORM_ROLE');
    }

    const result = await dbPool.query(
        `UPDATE users
         SET platform_role = $2,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING ${USER_COLUMNS}`,
        [userId, platformRole]
    );

    if (result.rowCount === 0) {
        throw notFound(`User with ID ${userId} not found.`);
    }

    return result.rows[0];
};

// Unused and incomplete. Sign-in lives in modules/auth/services/auth.service.js,
// with the rate limits. Do not connect this one to a route.

export default loginUserService =>async ( userData) => {

    const { email , password  } = userData ;

    // Find the user by the emil

    const result  = await dbPool.query(findUserByEmailQuery , [email]);

    const user = result.rows[0];

    // verify password 

    const isPasswordValid = user ? await verifyPassword(password) : false;

    if( !user || !isPasswordValid || !user.is_active || !user.email_verified_at){

        throw new AppError(
            'Invalid email or password',
            HTTP_STATUS.UNAUTHORIZED,
            'INVALID_CREDENTIALS'
        );
    }


    // update last login 

    await dbPool.query( updateLastLoginQuery , [user.id] )

    // Generate the access token

    const accessToken = await signAccessToken(user.id)

    return{

       accessToken,
       tokenType: 'Bearer',
       expiresIn: env.JWT_EXPIRES_IN,


       user:{

        id: user.id,
        first_name:user.first_name,
        last_name:user.last_name,

        email:user.email,
        is_active:user.is_active,
        email_verified_at: user.email_verified_at
       }


    }

}