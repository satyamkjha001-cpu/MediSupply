
import dbPool from '../../config/database.js';

import AppError from '../../utils/app-error.js';
import { HTTP_STATUS } from '../../utils/constants.js';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ORGANIZATION_COLUMNS = `
    id,
    name,
    email,
    phone,
    address,
    created_at,
    updated_at
`;

const ALLOWED_UPDATE_FIELDS = [
    'name',
    'email',
    'phone',
    'address'
];

const ALLOWED_SORT_COLUMNS = [
    'id',
    'name',
    'email',
    'created_at',
    'updated_at'
];

const ALLOWED_FILTER_FIELDS = [
    'name',
    'email'
];

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

// PostgreSQL BIGINT maximum value
const MAX_BIGINT = '9223372036854775807';
const ID_REGEX = /^[1-9]\d*$/;

// PostgreSQL error codes
const PG_UNIQUE_VIOLATION = '23505';
const PG_FOREIGN_KEY_VIOLATION = '23503';

// ---------------------------------------------------------------------------
// Helper Functions
// ---------------------------------------------------------------------------

// Create application errors
const createError = (message, status, code) =>
    new AppError(message, status, code);

// Validate PostgreSQL BIGINT ID without converting it to Number
const validateId = (id) => {
    const value = String(id);

    const isTooLarge =
        value.length > MAX_BIGINT.length ||
        (
            value.length === MAX_BIGINT.length &&
            value > MAX_BIGINT
        );

    if (!ID_REGEX.test(value) || isTooLarge) {
        throw createError(
            'Invalid organization ID',
            HTTP_STATUS.BAD_REQUEST,
            'INVALID_ID'
        );
    }

    return value;
};

// Validate and normalize pagination
const getPagination = (options = {}) => {
    const parseValue = (value, defaultValue, field) => {
        if (value === undefined || value === null || value === '') {
            return defaultValue;
        }

        const stringValue = String(value);

        if (!/^[1-9]\d*$/.test(stringValue)) {
            throw createError(
                `Invalid pagination parameter: ${field}`,
                HTTP_STATUS.BAD_REQUEST,
                'INVALID_PAGINATION'
            );
        }

        const number = Number(stringValue);

        if (!Number.isSafeInteger(number)) {
            throw createError(
                `Pagination parameter ${field} is too large`,
                HTTP_STATUS.BAD_REQUEST,
                'INVALID_PAGINATION'
            );
        }

        return number;
    };

    const page = parseValue(options.page, DEFAULT_PAGE, 'page');

    const requestedLimit = parseValue(
        options.limit,
        DEFAULT_LIMIT,
        'limit'
    );

    const limit = Math.min(requestedLimit, MAX_LIMIT);
    const offset = (page - 1) * limit;

    if (!Number.isSafeInteger(offset)) {
        throw createError(
            'Requested page is too large',
            HTTP_STATUS.BAD_REQUEST,
            'INVALID_PAGINATION'
        );
    }

    return {
        page,
        limit,
        offset
    };
};

// Escape SQL LIKE wildcard characters
const escapeLikePattern = (value) =>
    String(value).replace(/[\\%_]/g, '\\$&');

// Validate sorting fields and order
const buildOrderByClause = (sortBy = 'id', order = 'ASC') => {
    if (
        typeof sortBy !== 'string' ||
        !ALLOWED_SORT_COLUMNS.includes(sortBy)
    ) {
        throw createError(
            'Invalid sorting field',
            HTTP_STATUS.BAD_REQUEST,
            'INVALID_SORT_FIELD'
        );
    }

    if (
        typeof order !== 'string' ||
        !['ASC', 'DESC'].includes(order.toUpperCase())
    ) {
        throw createError(
            'Invalid sorting order',
            HTTP_STATUS.BAD_REQUEST,
            'INVALID_SORT_ORDER'
        );
    }

    const sortOrder = order.toUpperCase();

    // ID provides stable ordering when multiple records have equal values
    return sortBy === 'id'
        ? `ORDER BY id ${sortOrder}`
        : `ORDER BY ${sortBy} ${sortOrder}, id ASC`;
};

// Build not-found error
const buyerNotFoundError = (id) =>
    createError(
        `Buyer organization with ID ${id} not found`,
        HTTP_STATUS.NOT_FOUND,
        'BUYER_NOT_FOUND'
    );

// Handle duplicate email errors
const handleDatabaseError = (error) => {
    if (error.code === PG_UNIQUE_VIOLATION) {
        throw createError(
            'An organization with this email already exists',
            HTTP_STATUS.CONFLICT,
            'BUYER_ALREADY_EXISTS'
        );
    }

    if (error.code === PG_FOREIGN_KEY_VIOLATION) {
        throw createError(
            'Cannot delete this organization because it is referenced by other records',
            HTTP_STATUS.CONFLICT,
            'BUYER_IN_USE'
        );
    }

    throw error;
};

// ---------------------------------------------------------------------------
// 1. Create Buyer
// ---------------------------------------------------------------------------

const createBuyerService = async (data) => {
    const { name, email, phone, address } = data;

    const query = `
        INSERT INTO organizations (
            name,
            email,
            phone,
            address
        )
        VALUES ($1, $2, $3, $4)
        RETURNING ${ORGANIZATION_COLUMNS}
    `;

    const values = [
        name,
        email,
        phone ?? null,
        address ?? null
    ];

    try {
        const result = await dbPool.query(query, values);

        return result.rows[0];

    } catch (error) {
        handleDatabaseError(error);
    }
};

// ---------------------------------------------------------------------------
// 2. Get All Buyers
// ---------------------------------------------------------------------------

const getAllBuyersService = async () => {
    const query = `
        SELECT ${ORGANIZATION_COLUMNS}
        FROM organizations
        ORDER BY id ASC
    `;

    const result = await dbPool.query(query);

    return result.rows;
};

// ---------------------------------------------------------------------------
// 3. Get Buyer By ID
// ---------------------------------------------------------------------------

const getBuyerByIdService = async (id) => {
    const validId = validateId(id);

    const query = `
        SELECT ${ORGANIZATION_COLUMNS}
        FROM organizations
        WHERE id = $1
    `;

    const result = await dbPool.query(query, [validId]);

    if (result.rowCount === 0) {
        throw buyerNotFoundError(validId);
    }

    return result.rows[0];
};

// ---------------------------------------------------------------------------
// 4. Update Buyer
// ---------------------------------------------------------------------------

const updateBuyerService = async (id, data = {}) => {
    const validId = validateId(id);

    const fields = Object.keys(data);

    // Reject unknown update fields
    const invalidFields = fields.filter(
        (field) => !ALLOWED_UPDATE_FIELDS.includes(field)
    );

    if (invalidFields.length > 0) {
        throw createError(
            `Invalid update fields: ${invalidFields.join(', ')}`,
            HTTP_STATUS.BAD_REQUEST,
            'INVALID_UPDATE_FIELDS'
        );
    }

    if (fields.length === 0) {
        throw createError(
            'At least one field is required for update',
            HTTP_STATUS.BAD_REQUEST,
            'NO_VALID_UPDATE_FIELDS'
        );
    }

    // Build parameterized SET clauses
    const setClauses = fields.map(
        (field, index) => `${field} = $${index + 1}`
    );

    const values = fields.map((field) => data[field]);

    values.push(validId);

    const query = `
        UPDATE organizations
        SET
            ${setClauses.join(', ')},
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $${values.length}
        RETURNING ${ORGANIZATION_COLUMNS}
    `;

    try {
        const result = await dbPool.query(query, values);

        if (result.rowCount === 0) {
            throw buyerNotFoundError(validId);
        }

        return result.rows[0];

    } catch (error) {
        handleDatabaseError(error);
    }
};

// ---------------------------------------------------------------------------
// 5. Delete Buyer
// ---------------------------------------------------------------------------

const deleteBuyerService = async (id) => {
    const validId = validateId(id);

    const query = `
        DELETE FROM organizations
        WHERE id = $1
        RETURNING id
    `;

    try {
        const result = await dbPool.query(query, [validId]);

        if (result.rowCount === 0) {
            throw buyerNotFoundError(validId);
        }

        return result.rows[0];

    } catch (error) {
        handleDatabaseError(error);
    }
};

// ---------------------------------------------------------------------------
// 6. Check Buyer Existence
// ---------------------------------------------------------------------------

const buyerExists = async (id) => {
    const validId = validateId(id);

    const query = `
        SELECT EXISTS (
            SELECT 1
            FROM organizations
            WHERE id = $1
        ) AS exists
    `;

    const result = await dbPool.query(query, [validId]);

    return result.rows[0].exists;
};

// ---------------------------------------------------------------------------
// 7. Search Buyers
// ---------------------------------------------------------------------------

const searchBuyersService = async (searchTerm, options = {}) => {
    if (
        typeof searchTerm !== 'string' ||
        searchTerm.trim() === ''
    ) {
        throw createError(
            'Search term is required',
            HTTP_STATUS.BAD_REQUEST,
            'MISSING_SEARCH_TERM'
        );
    }

    const { limit, offset } = getPagination(options);

    const pattern = `%${escapeLikePattern(searchTerm.trim())}%`;

    const query = `
        SELECT ${ORGANIZATION_COLUMNS}
        FROM organizations
        WHERE
            name ILIKE $1 ESCAPE E'\\\\'
            OR email ILIKE $1 ESCAPE E'\\\\'
            OR phone ILIKE $1 ESCAPE E'\\\\'
        ORDER BY id ASC
        LIMIT $2
        OFFSET $3
    `;

    const result = await dbPool.query(
        query,
        [pattern, limit, offset]
    );

    return result.rows;
};

// ---------------------------------------------------------------------------
// 8. Filter Buyers
// ---------------------------------------------------------------------------

const filterBuyersService = async (filters = {}, options = {}) => {
    const { limit, offset } = getPagination(options);

    const conditions = [];
    const values = [];

    for (const [field, value] of Object.entries(filters)) {
        if (!ALLOWED_FILTER_FIELDS.includes(field)) {
            throw createError(
                `Invalid filter field: ${field}`,
                HTTP_STATUS.BAD_REQUEST,
                'INVALID_FILTER_FIELD'
            );
        }

        if (value === undefined || value === null || value === '') {
            continue;
        }

        if (typeof value !== 'string') {
            throw createError(
                `Invalid filter value for ${field}`,
                HTTP_STATUS.BAD_REQUEST,
                'INVALID_FILTER_VALUE'
            );
        }

        values.push(
            `%${escapeLikePattern(value.trim())}%`
        );

        conditions.push(
            `${field} ILIKE $${values.length} ESCAPE E'\\\\'`
        );
    }

    const whereClause = conditions.length
        ? `WHERE ${conditions.join(' AND ')}`
        : '';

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

// ---------------------------------------------------------------------------
// 9. Get Sorted Buyers
// ---------------------------------------------------------------------------

const getBuyersSortedService = async (
    sortBy = 'id',
    order = 'ASC'
) => {
    const orderByClause = buildOrderByClause(sortBy, order);

    const query = `
        SELECT ${ORGANIZATION_COLUMNS}
        FROM organizations
        ${orderByClause}
    `;

    const result = await dbPool.query(query);

    return result.rows;
};

// ---------------------------------------------------------------------------
// 10. Advanced Buyer Search
// ---------------------------------------------------------------------------

const searchBuyersAdvancedService = async (options = {}) => {
    const {
        searchTerm,
        sortBy = 'id',
        order = 'ASC'
    } = options;

    const { page, limit, offset } = getPagination(options);

    const orderByClause = buildOrderByClause(sortBy, order);

    const conditions = [];
    const values = [];

    if (searchTerm !== undefined && searchTerm !== null) {
        if (
            typeof searchTerm !== 'string' ||
            searchTerm.trim() === ''
        ) {
            throw createError(
                'Search term is invalid',
                HTTP_STATUS.BAD_REQUEST,
                'INVALID_SEARCH_TERM'
            );
        }

        values.push(
            `%${escapeLikePattern(searchTerm.trim())}%`
        );

        conditions.push(`
            (
                name ILIKE $${values.length} ESCAPE E'\\\\'
                OR email ILIKE $${values.length} ESCAPE E'\\\\'
                OR phone ILIKE $${values.length} ESCAPE E'\\\\'
            )
        `);
    }

    const whereClause = conditions.length
        ? `WHERE ${conditions.join(' AND ')}`
        : '';

    // Get total matching records
    const countQuery = `
        SELECT COUNT(*) AS total
        FROM organizations
        ${whereClause}
    `;

    const countResult = await dbPool.query(
        countQuery,
        values
    );

    const total = Number(countResult.rows[0].total);

    // Get paginated records
    const dataValues = [...values, limit, offset];

    const dataQuery = `
        SELECT ${ORGANIZATION_COLUMNS}
        FROM organizations
        ${whereClause}
        ${orderByClause}
        LIMIT $${dataValues.length - 1}
        OFFSET $${dataValues.length}
    `;

    const result = await dbPool.query(
        dataQuery,
        dataValues
    );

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

// ---------------------------------------------------------------------------
// 11. Get Total Buyers Count
// ---------------------------------------------------------------------------

const getBuyersCountService = async () => {
    const query = `
        SELECT COUNT(*) AS total
        FROM organizations
    `;

    const result = await dbPool.query(query);

    return Number(result.rows[0].total);
};

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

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
