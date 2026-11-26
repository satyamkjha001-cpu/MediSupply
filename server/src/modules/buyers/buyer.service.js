import dbPool from '../../config/database.js';

import AppError from '../../utils/app-error.js';
import { HTTP_STATUS } from '../../utils/constants.js';

/* -------------------------------------------------------------------------- */
/*                                  Constants                                 */
/* -------------------------------------------------------------------------- */

// Columns returned for every organization query
const ORGANIZATION_COLUMNS = `
    id,
    name,
    email,
    phone,
    address,
    created_at,
    updated_at
`;

// Fields that are allowed to be modified through an update
const ALLOWED_UPDATE_FIELDS = ['name', 'email', 'phone', 'address'];

// Fields that can be used for sorting (whitelist prevents SQL injection)
const ALLOWED_SORT_COLUMNS = ['id', 'name', 'email', 'created_at', 'updated_at'];

// Fields that can be used for filtering (whitelist prevents SQL injection)
const ALLOWED_FILTER_FIELDS = ['name', 'email'];

// Pagination defaults
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

// PostgreSQL error codes we translate into friendly API errors
const PG_UNIQUE_VIOLATION = '23505';
const PG_FOREIGN_KEY_VIOLATION = '23503';

/* -------------------------------------------------------------------------- */
/*                               Helper functions                             */
/* -------------------------------------------------------------------------- */

/**
 * Normalizes page/limit values into safe integers and computes the offset.
 * Falls back to defaults for missing or invalid input and caps the limit.
 */
const getPagination = (options = {}) => {
    const page = Math.max(1, parseInt(options.page, 10) || DEFAULT_PAGE);
    const limit = Math.min(
        MAX_LIMIT,
        Math.max(1, parseInt(options.limit, 10) || DEFAULT_LIMIT)
    );

    return { page, limit, offset: (page - 1) * limit };
};

/**
 * Escapes LIKE/ILIKE wildcard characters (%, _ and \) so that user input is
 * matched literally instead of acting as a pattern.
 */
const escapeLikePattern = (value) =>
    String(value).replace(/[\\%_]/g, '\\$&');

/**
 * Validates the sort column and order against whitelists and returns a safe
 * ORDER BY clause. "id" is always added as a tie-breaker so pagination
 * results stay stable when many rows share the same sort value.
 */
const buildOrderByClause = (sortBy = 'id', order = 'ASC') => {
    if (!ALLOWED_SORT_COLUMNS.includes(sortBy)) {
        throw new AppError(
            'Invalid sorting field',
            HTTP_STATUS.BAD_REQUEST,
            'INVALID_SORT_FIELD'
        );
    }

    const sortOrder = String(order).toUpperCase();

    if (!['ASC', 'DESC'].includes(sortOrder)) {
        throw new AppError(
            'Invalid sorting order',
            HTTP_STATUS.BAD_REQUEST,
            'INVALID_SORT_ORDER'
        );
    }

    return sortBy === 'id'
        ? `ORDER BY id ${sortOrder}`
        : `ORDER BY ${sortBy} ${sortOrder}, id ASC`;
};

/**
 * Builds the AppError thrown when an organization does not exist.
 */
const buyerNotFoundError = (id) =>
    new AppError(
        `Buyer organization with ID ${id} not found`,
        HTTP_STATUS.NOT_FOUND,
        'BUYER_NOT_FOUND'
    );

/* -------------------------------------------------------------------------- */
/*                                  Services                                  */
/* -------------------------------------------------------------------------- */

// 1. Create buyer organization
const createBuyerService = async (data) => {
    const { name, email, phone, address } = data;

    const query = `
        INSERT INTO organizations (name, email, phone, address)
        VALUES ($1, $2, $3, $4)
        RETURNING ${ORGANIZATION_COLUMNS}
    `;

    // Optional fields are stored as NULL when not provided
    const values = [name, email, phone ?? null, address ?? null];

    try {
        const result = await dbPool.query(query, values);
        return result.rows[0];
    } catch (error) {
        // Duplicate value on a unique column (e.g. email)
        if (error.code === PG_UNIQUE_VIOLATION) {
            throw new AppError(
                'A buyer organization with this email already exists',
                HTTP_STATUS.CONFLICT,
                'BUYER_ALREADY_EXISTS'
            );
        }
        throw error;
    }
};


// 2. Get all buyer organizations
const getAllBuyersService = async () => {
    const query = `
        SELECT ${ORGANIZATION_COLUMNS}
        FROM organizations
        ORDER BY id ASC
    `;

    const result = await dbPool.query(query);

    return result.rows;
};


// 3. Get buyer organization by ID
const getBuyerByIdService = async (id) => {
    const query = `
        SELECT ${ORGANIZATION_COLUMNS}
        FROM organizations
        WHERE id = $1
    `;

    const result = await dbPool.query(query, [id]);

    if (result.rowCount === 0) {
        throw buyerNotFoundError(id);
    }

    return result.rows[0];
};


// 4. Update buyer organization
const updateBuyerService = async (id, data = {}) => {
    // Keep only whitelisted fields that actually have a value.
    // Whitelisting guarantees column names are never user-controlled.
    const fields = Object.keys(data).filter(
        (field) =>
            ALLOWED_UPDATE_FIELDS.includes(field) && data[field] !== undefined
    );

    if (fields.length === 0) {
        throw new AppError(
            'No valid fields provided for update',
            HTTP_STATUS.BAD_REQUEST,
            'NO_VALID_UPDATE_FIELDS'
        );
    }

    // Build "column = $n" pairs; values stay parameterized
    const setClauses = fields.map((field, index) => `${field} = $${index + 1}`);
    const values = fields.map((field) => data[field]);

    // The ID is the last parameter, used in the WHERE clause
    values.push(id);

    const query = `
        UPDATE organizations
        SET ${setClauses.join(', ')},
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $${values.length}
        RETURNING ${ORGANIZATION_COLUMNS}
    `;

    try {
        const result = await dbPool.query(query, values);

        if (result.rowCount === 0) {
            throw buyerNotFoundError(id);
        }

        return result.rows[0];
    } catch (error) {
        // Updating to a value that already exists on a unique column
        if (error.code === PG_UNIQUE_VIOLATION) {
            throw new AppError(
                'A buyer organization with this email already exists',
                HTTP_STATUS.CONFLICT,
                'BUYER_ALREADY_EXISTS'
            );
        }
        throw error;
    }
};


// 5. Delete buyer organization
const deleteBuyerService = async (id) => {
    const query = `
        DELETE FROM organizations
        WHERE id = $1
        RETURNING id
    `;

    try {
        const result = await dbPool.query(query, [id]);

        if (result.rowCount === 0) {
            throw buyerNotFoundError(id);
        }

        return result.rows[0];
    } catch (error) {
        // Organization is still referenced by other tables (orders, users, etc.)
        if (error.code === PG_FOREIGN_KEY_VIOLATION) {
            throw new AppError(
                'Cannot delete this buyer organization because it is referenced by other records',
                HTTP_STATUS.CONFLICT,
                'BUYER_IN_USE'
            );
        }
        throw error;
    }
};


// 6. Check whether an organization exists
const buyerExists = async (id) => {
    const query = `
        SELECT 1
        FROM organizations
        WHERE id = $1
        LIMIT 1
    `;

    const result = await dbPool.query(query, [id]);

    return result.rowCount > 0;
};


// 7. Search buyer organizations (paginated)
const searchBuyersService = async (searchTerm, options = {}) => {
    const { limit, offset } = getPagination(options);

    // Escape wildcards so "%" or "_" typed by the user are matched literally
    const pattern = `%${escapeLikePattern(searchTerm ?? '')}%`;

    const query = `
        SELECT ${ORGANIZATION_COLUMNS}
        FROM organizations
        WHERE name ILIKE $1
           OR email ILIKE $1
           OR phone ILIKE $1
        ORDER BY id ASC
        LIMIT $2 OFFSET $3
    `;

    const result = await dbPool.query(query, [pattern, limit, offset]);

    return result.rows;
};


// 8. Filter buyer organizations (paginated)
const filterBuyersService = async (filters = {}, options = {}) => {
    const { limit, offset } = getPagination(options);

    const conditions = [];
    const values = [];

    for (const [field, value] of Object.entries(filters)) {
        // Ignore unknown fields and empty values
        if (
            !ALLOWED_FILTER_FIELDS.includes(field) ||
            value === undefined ||
            value === null ||
            String(value).trim() === ''
        ) {
            continue;
        }

        values.push(`%${escapeLikePattern(String(value).trim())}%`);
        conditions.push(`${field} ILIKE $${values.length}`);
    }

    const whereClause = conditions.length
        ? `WHERE ${conditions.join(' AND ')}`
        : '';

    // LIMIT and OFFSET parameters come after the filter parameters
    values.push(limit, offset);

    const query = `
        SELECT ${ORGANIZATION_COLUMNS}
        FROM organizations
        ${whereClause}
        ORDER BY id ASC
        LIMIT $${values.length - 1}
        OFFSET $${values.length}
    `;

    const result = await dbPool.query(query, values);

    return result.rows;
};


// 9. Get buyer organizations sorted by a given field
const getBuyersSortedService = async (sortBy = 'id', order = 'ASC') => {
    // Throws a 400 error if the field or order is invalid
    const orderByClause = buildOrderByClause(sortBy, order);

    const query = `
        SELECT ${ORGANIZATION_COLUMNS}
        FROM organizations
        ${orderByClause}
    `;

    const result = await dbPool.query(query);

    return result.rows;
};


// 10. Advanced search (search + sort + pagination + total count)
const searchBuyersAdvancedService = async (options = {}) => {
    const { searchTerm, sortBy = 'id', order = 'ASC' } = options;

    const { page, limit, offset } = getPagination(options);

    // Validate sorting first so we fail fast before touching the database
    const orderByClause = buildOrderByClause(sortBy, order);

    const conditions = [];
    const values = [];

    if (searchTerm) {
        values.push(`%${escapeLikePattern(searchTerm)}%`);

        conditions.push(`
            (
                name ILIKE $${values.length}
                OR email ILIKE $${values.length}
                OR phone ILIKE $${values.length}
            )
        `);
    }

    const whereClause = conditions.length
        ? `WHERE ${conditions.join(' AND ')}`
        : '';

    // Total number of matching rows (used for pagination metadata)
    const countQuery = `
        SELECT COUNT(*) AS total
        FROM organizations
        ${whereClause}
    `;

    const countResult = await dbPool.query(countQuery, values);
    const total = Number(countResult.rows[0].total);

    // Page of results; LIMIT and OFFSET follow the search parameters
    const dataValues = [...values, limit, offset];

    const dataQuery = `
        SELECT ${ORGANIZATION_COLUMNS}
        FROM organizations
        ${whereClause}
        ${orderByClause}
        LIMIT $${dataValues.length - 1}
        OFFSET $${dataValues.length}
    `;

    const result = await dbPool.query(dataQuery, dataValues);

    return {
        buyers: result.rows,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
        }
    };
};


// 11. Get total organization count
const getBuyersCountService = async () => {
    const query = `
        SELECT COUNT(*) AS total
        FROM organizations
    `;

    const result = await dbPool.query(query);

    return Number(result.rows[0].total);
};


export {
    createBuyerService,
    getAllBuyersService,
    getBuyerByIdService,
    updateBuyerService,
    deleteBuyerService,
    buyerExists,
    searchBuyersService,
    filterBuyersService,
    getBuyersSortedService,
    searchBuyersAdvancedService,
    getBuyersCountService
};