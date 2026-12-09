import dbPool from '../../../../config/database.js';
import AppError from '../../../../utils/app-error.js';
import { HTTP_STATUS } from '../../../../utils/constants.js';

const PRODUCT_COLS = `
    id,
    name,
    generic_name,
    manufacturer,
    strength,
    dosage_form,
    pack_size,
    description,
    created_at,
    updated_at
`;

const UPDATE_FIELDS = [
    'name',
    'generic_name',
    'manufacturer',
    'strength',
    'dosage_form',
    'pack_size',
    'description',
];
const FILTER_FIELDS = ['manufacturer', 'dosage_form', 'strength', 'pack_size'];
const SORT_FIELDS = [
    'id',
    'name',
    'generic_name',
    'manufacturer',
    'dosage_form',
    'strength',
    'pack_size',
    'created_at',
    'updated_at',
];
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;
const MAX_BIGINT = 9223372036854775807n;

function badRequest(message, code) {
    return new AppError(message, HTTP_STATUS.BAD_REQUEST, code);
}

function parseId(id) {
    const value = String(id);
    if (!/^[1-9]\d*$/.test(value)) {
        throw badRequest('Product ID must be a positive integer.', 'INVALID_PRODUCT_ID');
    }
    if (BigInt(value) > MAX_BIGINT) {
        throw badRequest('Product ID exceeds the PostgreSQL BIGINT limit.', 'INVALID_PRODUCT_ID');
    }
    return value;
}

function parseStrictInteger(value, name, { minimum, maximum } = {}) {
    const text = typeof value === 'number' ? String(value) : value;
    if (typeof text !== 'string' && typeof text !== 'number') {
        throw badRequest(`${name} must be an integer.`, `INVALID_${name.toUpperCase()}`);
    }
    const stringValue = String(text);
    if (!/^\d+$/.test(stringValue)) {
        throw badRequest(`${name} must be an integer.`, `INVALID_${name.toUpperCase()}`);
    }
    const parsed = Number(stringValue);
    if (!Number.isSafeInteger(parsed)) {
        throw badRequest(`${name} is too large.`, `INVALID_${name.toUpperCase()}`);
    }
    if (minimum !== undefined && parsed < minimum) {
        throw badRequest(`${name} must be at least ${minimum}.`, `INVALID_${name.toUpperCase()}`);
    }
    if (maximum !== undefined && parsed > maximum) {
        throw badRequest(`${name} must be at most ${maximum}.`, `INVALID_${name.toUpperCase()}`);
    }
    return parsed;
}

function validatePagination(page = 1, limit = DEFAULT_LIMIT) {
    const currentPage = parseStrictInteger(page, 'Page', { minimum: 1 });
    const pageLimit = parseStrictInteger(limit, 'Limit', { minimum: 1, maximum: MAX_LIMIT });
    const offset = (currentPage - 1) * pageLimit;
    if (!Number.isSafeInteger(offset) || offset < 0) {
        throw badRequest('Pagination offset is too large.', 'INVALID_OFFSET');
    }
    return { page: currentPage, limit: pageLimit, offset };
}

function validateDirectOffset(offset = 0) {
    return parseStrictInteger(offset, 'Offset', { minimum: 0 });
}

function validateSort(sortBy = 'name', order = 'ASC') {
    if (typeof sortBy !== 'string' || !SORT_FIELDS.includes(sortBy)) {
        throw badRequest(
            `Invalid sort field. Allowed: ${SORT_FIELDS.join(', ')}`,
            'INVALID_SORT_FIELD'
        );
    }
    if (typeof order !== 'string') {
        throw badRequest('Sort order must be ASC or DESC.', 'INVALID_SORT_ORDER');
    }
    const sortOrder = order.toUpperCase();
    if (!['ASC', 'DESC'].includes(sortOrder)) {
        throw badRequest('Sort order must be ASC or DESC.', 'INVALID_SORT_ORDER');
    }
    return { sortBy, sortOrder };
}

function isPlainObject(value) {
    return value !== null &&
        typeof value === 'object' &&
        (Object.getPrototypeOf(value) === Object.prototype ||
            Object.getPrototypeOf(value) === null);
}

function validateFilters(filters) {
    if (!isPlainObject(filters)) {
        throw badRequest('Filters must be a plain object.', 'INVALID_FILTERS');
    }

    const unknownFields = Object.keys(filters).filter(field => !FILTER_FIELDS.includes(field));
    if (unknownFields.length > 0) {
        throw badRequest(
            `Unknown filter field(s): ${unknownFields.join(', ')}.`,
            'INVALID_FILTERS'
        );
    }

    for (const [field, value] of Object.entries(filters)) {
        if (value !== null && typeof value !== 'string') {
            throw badRequest(`Filter ${field} must be a string or null.`, 'INVALID_FILTERS');
        }
        if (value !== null && value.trim() === '') {
            throw badRequest(`Filter ${field} must not be an empty string.`, 'INVALID_FILTERS');
        }
    }

    return filters;
}

function escapeLike(value) {
    return `%${value.trim().replace(/[!\\%_]/g, '!$&')}%`;
}

function buildFilterConditions(filters) {
    const conditions = [];
    const values = [];
    for (const [field, rawValue] of Object.entries(filters)) {
        if (rawValue === null || rawValue === undefined) continue;
        const value = rawValue.trim();
        if (!value) continue;
        values.push(escapeLike(value));
        conditions.push(`${field} ILIKE $${values.length} ESCAPE '!'`);
    }
    return { conditions, values };
}

export async function createProductService(data) {
    const {
        name,
        generic_name,
        manufacturer,
        strength,
        dosage_form,
        pack_size,
        description,
    } = data;

    const result = await dbPool.query(
        `INSERT INTO products (name, generic_name, manufacturer, strength, dosage_form, pack_size, description)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING ${PRODUCT_COLS}`,
        [name, generic_name, manufacturer, strength, dosage_form, pack_size, description]
    );
    return result.rows[0];
}

export async function getAllProductsService() {
    const result = await dbPool.query(
        `SELECT ${PRODUCT_COLS}
         FROM products
         ORDER BY id ASC`
    );
    return result.rows;
}

export async function getProductByIdService(id) {
    const productId = parseId(id);
    const result = await dbPool.query(
        `SELECT ${PRODUCT_COLS}
         FROM products
         WHERE id = $1`,
        [productId]
    );
    if (result.rowCount === 0) {
        throw new AppError(
            `Product with ID ${productId} not found`,
            HTTP_STATUS.NOT_FOUND,
            'PRODUCT_NOT_FOUND'
        );
    }
    return result.rows[0];
}

export async function updateProductService(id, data) {
    const productId = parseId(id);
    if (!isPlainObject(data)) {
        throw badRequest('Request body must be a plain object.', 'INVALID_REQUEST_BODY');
    }

    const unknownFields = Object.keys(data).filter(field => !UPDATE_FIELDS.includes(field));
    if (unknownFields.length > 0) {
        throw badRequest(
            `Unknown product field(s): ${unknownFields.join(', ')}.`,
            'UNKNOWN_PRODUCT_FIELD'
        );
    }

    const fields = Object.keys(data);
    if (fields.length === 0) {
        throw badRequest('No valid fields provided for update', 'NO_VALID_FIELDS');
    }

    const setClauses = fields.map((fieldName, index) => `${fieldName} = $${index + 1}`);
    const values = fields.map(fieldName => data[fieldName]);
    values.push(productId);

    const result = await dbPool.query(
        `UPDATE products
         SET ${setClauses.join(', ')}, updated_at = NOW()
         WHERE id = $${values.length}
         RETURNING ${PRODUCT_COLS}`,
        values
    );
    if (result.rowCount === 0) {
        throw new AppError(
            `Product with ID ${productId} not found`,
            HTTP_STATUS.NOT_FOUND,
            'PRODUCT_NOT_FOUND'
        );
    }
    return result.rows[0];
}

export async function deleteProductService(id) {
    const productId = parseId(id);

    const [rfqResult, supplierResult] = await Promise.all([
        dbPool.query('SELECT EXISTS(SELECT 1 FROM rfq_items WHERE product_id = $1) AS referenced', [productId]),
        dbPool.query('SELECT EXISTS(SELECT 1 FROM supplier_products WHERE product_id = $1) AS referenced', [productId]),
    ]);

    if (rfqResult.rows[0].referenced || supplierResult.rows[0].referenced) {
        throw new AppError(
            `Product with ID ${productId} is referenced and cannot be deleted`,
            HTTP_STATUS.CONFLICT,
            'PRODUCT_IN_USE'
        );
    }

    try {
        const result = await dbPool.query(
            `DELETE FROM products
             WHERE id = $1
             RETURNING ${PRODUCT_COLS}`,
            [productId]
        );
        if (result.rowCount === 0) {
            throw new AppError(
                `Product with ID ${productId} not found`,
                HTTP_STATUS.NOT_FOUND,
                'PRODUCT_NOT_FOUND'
            );
        }
        return result.rows[0];
    } catch (error) {
        if (error.code === '23503') {
            throw new AppError(
                `Product with ID ${productId} is referenced and cannot be deleted`,
                HTTP_STATUS.CONFLICT,
                'PRODUCT_IN_USE'
            );
        }
        throw error;
    }
}

export async function searchProductsService(searchTerm, options = {}) {
    if (typeof searchTerm !== 'string' || !searchTerm.trim()) {
        throw badRequest('Search term must be a non-empty string', 'INVALID_SEARCH_TERM');
    }
    if (!isPlainObject(options)) {
        throw badRequest('Search options must be a plain object.', 'INVALID_OPTIONS');
    }

    const limit = options.limit === undefined ? DEFAULT_LIMIT : parseStrictInteger(options.limit, 'Limit', { minimum: 1, maximum: MAX_LIMIT });
    const offset = options.offset === undefined ? 0 : validateDirectOffset(options.offset);
    const pattern = escapeLike(searchTerm);
    const whereClause = `(name ILIKE $1 ESCAPE '!'
        OR generic_name ILIKE $1 ESCAPE '!'
        OR manufacturer ILIKE $1 ESCAPE '!'
        OR dosage_form ILIKE $1 ESCAPE '!'
        OR description ILIKE $1 ESCAPE '!')`;

    const [dataResult, countResult] = await Promise.all([
        dbPool.query(
            `SELECT ${PRODUCT_COLS}
             FROM products
             WHERE ${whereClause}
             ORDER BY name ASC, id ASC
             LIMIT $2 OFFSET $3`,
            [pattern, limit, offset]
        ),
        dbPool.query(`SELECT COUNT(*) AS total FROM products WHERE ${whereClause}`, [pattern]),
    ]);

    return { count: Number(countResult.rows[0].total), data: dataResult.rows };
}

export async function filterProductsService(filters, options = {}) {
    validateFilters(filters);
    if (!isPlainObject(options)) {
        throw badRequest('Filter options must be a plain object.', 'INVALID_OPTIONS');
    }

    const { conditions, values } = buildFilterConditions(filters);
    if (conditions.length === 0) {
        throw badRequest('At least one valid filter is required', 'NO_VALID_FILTERS');
    }

    const limit = options.limit === undefined ? DEFAULT_LIMIT : parseStrictInteger(options.limit, 'Limit', { minimum: 1, maximum: MAX_LIMIT });
    const offset = options.offset === undefined ? 0 : validateDirectOffset(options.offset);
    const whereClause = conditions.join(' AND ');
    const dataValues = [...values, limit, offset];

    const [dataResult, countResult] = await Promise.all([
        dbPool.query(
            `SELECT ${PRODUCT_COLS}
             FROM products
             WHERE ${whereClause}
             ORDER BY name ASC, id ASC
             LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}`,
            dataValues
        ),
        dbPool.query(`SELECT COUNT(*) AS total FROM products WHERE ${whereClause}`, values),
    ]);

    return { count: Number(countResult.rows[0].total), data: dataResult.rows };
}

export async function getProductsPaginatedService(options = {}) {
    if (!isPlainObject(options)) {
        throw badRequest('Pagination options must be a plain object.', 'INVALID_OPTIONS');
    }
    const { page, limit, offset } = validatePagination(options.page, options.limit);
    const [dataResult, countResult] = await Promise.all([
        dbPool.query(
            `SELECT ${PRODUCT_COLS}
             FROM products
             ORDER BY id ASC
             LIMIT $1 OFFSET $2`,
            [limit, offset]
        ),
        dbPool.query('SELECT COUNT(*) AS total FROM products'),
    ]);
    const totalRecords = Number(countResult.rows[0].total);
    return {
        data: dataResult.rows,
        pagination: {
            page,
            limit,
            totalRecords,
            totalPages: Math.ceil(totalRecords / limit),
        },
    };
}

export async function getProductsSortedService(sortBy, order) {
    const { sortBy: field, sortOrder } = validateSort(sortBy, order);
    const orderClause = field === 'id'
        ? `id ${sortOrder}`
        : `${field} ${sortOrder}, id ASC`;
    const [dataResult, countResult] = await Promise.all([
        dbPool.query(
            `SELECT ${PRODUCT_COLS}
             FROM products
             ORDER BY ${orderClause}`
        ),
        dbPool.query('SELECT COUNT(*) AS total FROM products'),
    ]);
    return { count: Number(countResult.rows[0].total), data: dataResult.rows };
}

export async function searchProductsAdvancedService(options = {}) {
    if (!isPlainObject(options)) {
        throw badRequest('Advanced search options must be a plain object.', 'INVALID_OPTIONS');
    }

    const searchTerm = options.searchTerm;
    if (searchTerm !== undefined && searchTerm !== null && typeof searchTerm !== 'string') {
        throw badRequest('Search term must be a string or null.', 'INVALID_SEARCH_TERM');
    }
    const filters = options.filters === undefined ? {} : options.filters;
    validateFilters(filters);

    const { sortBy, sortOrder } = validateSort(options.sortBy, options.order);
    const { page, limit, offset } = validatePagination(options.page, options.limit);
    const conditions = [];
    const values = [];

    if (typeof searchTerm === 'string' && searchTerm.trim()) {
        values.push(escapeLike(searchTerm));
        conditions.push(
            `(name ILIKE $${values.length} ESCAPE '!'
              OR generic_name ILIKE $${values.length} ESCAPE '!'
              OR manufacturer ILIKE $${values.length} ESCAPE '!'
              OR dosage_form ILIKE $${values.length} ESCAPE '!'
              OR description ILIKE $${values.length} ESCAPE '!')`
        );
    }

    const filterConditions = buildFilterConditions(filters);
    const filterValuesOffset = values.length;
    for (let index = 0; index < filterConditions.values.length; index += 1) {
        values.push(filterConditions.values[index]);
    }
    filterConditions.conditions.forEach((condition, index) => {
        const placeholder = filterValuesOffset + index + 1;
        conditions.push(condition.replace(/\$\d+/g, `$${placeholder}`));
    });

    if (conditions.length === 0) {
        throw badRequest(
            'Provide a search term or at least one valid filter',
            'SEARCH_CRITERIA_REQUIRED'
        );
    }

    const whereClause = conditions.join(' AND ');
    const dataValues = [...values, limit, offset];
    const orderClause = sortBy === 'id'
        ? `id ${sortOrder}`
        : `${sortBy} ${sortOrder}, id ASC`;

    const [countResult, dataResult] = await Promise.all([
        dbPool.query(`SELECT COUNT(*) AS total FROM products WHERE ${whereClause}`, values),
        dbPool.query(
            `SELECT ${PRODUCT_COLS}
             FROM products
             WHERE ${whereClause}
             ORDER BY ${orderClause}
             LIMIT $${dataValues.length - 1} OFFSET $${dataValues.length}`,
            dataValues
        ),
    ]);

    const totalRecords = Number(countResult.rows[0].total);
    return {
        data: dataResult.rows,
        pagination: {
            page,
            limit,
            totalRecords,
            totalPages: Math.ceil(totalRecords / limit),
        },
    };
}

export async function productExists(id) {
    const productId = parseId(id);
    const result = await dbPool.query(
        'SELECT EXISTS(SELECT 1 FROM products WHERE id = $1) AS product_exists',
        [productId]
    );
    return result.rows[0].product_exists === true;
}
