
import dbPool from '../../config/database.js';
import AppError from '../../utils/app-error.js';
import { HTTP_STATUS } from '../../utils/constants.js';

// ─────────────────────────────────────────────────────────────────────────────
// COLUMNS returned by every product query.
// The products table has: id, name, generic_name, manufacturer, strength,
// dosage_form, pack_size, description, created_at, updated_at
// ─────────────────────────────────────────────────────────────────────────────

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


// ========================================
// CREATE
// ========================================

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


// ========================================
// READ
// ========================================

export async function getAllProductsService() {

    const result = await dbPool.query(
        `SELECT ${PRODUCT_COLS}
         FROM products
         ORDER BY id ASC`
    );

    return result.rows;
}


export async function getProductByIdService(id) {

    const result = await dbPool.query(
        `SELECT ${PRODUCT_COLS}
         FROM products
         WHERE id = $1`,
        [id]
    );

    if (result.rowCount === 0) {
        throw new AppError(
            `Product with ID ${id} not found`,
            HTTP_STATUS.NOT_FOUND,
            'PRODUCT_NOT_FOUND'
        );
    }

    return result.rows[0];
}


// ========================================
// UPDATE
// ========================================

export async function updateProductService(id, data) {

    const allowedFields = [
        'name', 'generic_name', 'manufacturer',
        'strength', 'dosage_form', 'pack_size', 'description',
    ];

    const fields = Object.keys(data).filter(f => allowedFields.includes(f));

    if (fields.length === 0) {
        throw new AppError(
            'No valid fields provided for update',
            HTTP_STATUS.BAD_REQUEST,
            'NO_VALID_FIELDS'
        );
    }

    // Build SQL SET clauses dynamically
    const setClauses = fields.map((fieldName, index) => {
        return `${fieldName} = $${index + 1}`;
    });

    // Collect the corresponding values from the request data
    const values = fields.map((fieldName) => {
        return data[fieldName];
    });

    // ID goes at the end as the final parameter
    values.push(id);

    const result = await dbPool.query(
        `UPDATE products
         SET ${setClauses.join(', ')}, updated_at = NOW()
         WHERE id = $${values.length}
         RETURNING ${PRODUCT_COLS}`,
        values
    );

    if (result.rowCount === 0) {
        throw new AppError(
            `Product with ID ${id} not found`,
            HTTP_STATUS.NOT_FOUND,
            'PRODUCT_NOT_FOUND'
        );
    }

    return result.rows[0];
}


// ========================================
// DELETE
// ========================================

export async function deleteProductService(id) {

    // Check whether this product is referenced by rfq_items before deleting.
    // rfq_items.product_id is nullable (FK), so a hard delete is possible,
    // but we warn if references exist — the caller decides.
    const refCheck = await dbPool.query(
        `SELECT COUNT(*) AS ref_count
         FROM rfq_items
         WHERE product_id = $1`,
        [id]
    );

    if (Number(refCheck.rows[0].ref_count) > 0) {
        throw new AppError(
            `Product with ID ${id} is referenced by one or more RFQ items and cannot be deleted`,
            HTTP_STATUS.CONFLICT,
            'PRODUCT_IN_USE'
        );
    }

    const result = await dbPool.query(
        `DELETE FROM products
         WHERE id = $1
         RETURNING ${PRODUCT_COLS}`,
        [id]
    );

    if (result.rowCount === 0) {
        throw new AppError(
            `Product with ID ${id} not found`,
            HTTP_STATUS.NOT_FOUND,
            'PRODUCT_NOT_FOUND'
        );
    }

    return result.rows[0];
}


// ========================================
// SEARCH
// ========================================

// Full-text ILIKE search across name, generic_name, manufacturer,
// dosage_form, and description.

export async function searchProductsService(searchTerm, options = {}) {

    if (typeof searchTerm !== 'string' || !searchTerm.trim()) {
        throw new AppError(
            'Search term must be a non-empty string',
            HTTP_STATUS.BAD_REQUEST,
            'INVALID_SEARCH_TERM'
        );
    }

    const limit  = Math.min(Math.max(Number(options.limit)  || 10, 1), 100);
    const offset = Math.max(Number(options.offset) || 0, 0);
    const pattern = `%${searchTerm.trim()}%`;

    const result = await dbPool.query(
        `SELECT ${PRODUCT_COLS}
         FROM products
         WHERE name         ILIKE $1
            OR generic_name ILIKE $1
            OR manufacturer ILIKE $1
            OR dosage_form  ILIKE $1
            OR description  ILIKE $1
         ORDER BY name ASC
         LIMIT $2 OFFSET $3`,
        [pattern, limit, offset]
    );

    return { count: result.rowCount, data: result.rows };
}


// ========================================
// FILTER
// ========================================

// Filter by exact/partial column values.
// Supported filter keys: manufacturer, dosage_form, strength, pack_size

export async function filterProductsService(filters, options = {}) {

    if (!filters || typeof filters !== 'object' || Array.isArray(filters)) {
        throw new AppError(
            'Filters must be an object',
            HTTP_STATUS.BAD_REQUEST,
            'INVALID_FILTERS'
        );
    }

    const allowedFilters = ['manufacturer', 'dosage_form', 'strength', 'pack_size'];

    const conditions = [];
    const values     = [];

    for (const [field, value] of Object.entries(filters)) {
        if (!allowedFilters.includes(field)) continue;
        if (value === undefined || value === null || value === '') continue;

        values.push(`%${String(value)}%`);
        conditions.push(`${field} ILIKE $${values.length}`);
    }

    if (conditions.length === 0) {
        throw new AppError(
            'At least one valid filter is required',
            HTTP_STATUS.BAD_REQUEST,
            'NO_VALID_FILTERS'
        );
    }

    const limit  = Math.min(Math.max(Number(options.limit)  || 10, 1), 100);
    const offset = Math.max(Number(options.offset) || 0, 0);

    values.push(limit, offset);

    const result = await dbPool.query(
        `SELECT ${PRODUCT_COLS}
         FROM products
         WHERE ${conditions.join(' AND ')}
         ORDER BY name ASC
         LIMIT $${values.length - 1}
         OFFSET $${values.length}`,
        values
    );

    return { count: result.rowCount, data: result.rows };
}


// ========================================
// PAGINATION
// ========================================

export async function getProductsPaginatedService(options = {}) {

    const page  = Math.max(Number(options.page)  || 1, 1);
    const limit = Math.min(Math.max(Number(options.limit) || 10, 1), 100);
    const offset = (page - 1) * limit;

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


// ========================================
// SORT
// ========================================

export async function getProductsSortedService(sortBy, order) {

    const validFields = ['id', 'name', 'generic_name', 'manufacturer', 'dosage_form', 'created_at'];

    if (!validFields.includes(sortBy)) {
        throw new AppError(
            `Invalid sort field. Allowed: ${validFields.join(', ')}`,
            HTTP_STATUS.BAD_REQUEST,
            'INVALID_SORT_FIELD'
        );
    }

    const sortOrder = String(order).toUpperCase();

    if (!['ASC', 'DESC'].includes(sortOrder)) {
        throw new AppError(
            'Sort order must be ASC or DESC',
            HTTP_STATUS.BAD_REQUEST,
            'INVALID_SORT_ORDER'
        );
    }

    const result = await dbPool.query(
        // sortBy and sortOrder are validated against whitelists — safe to interpolate.
        `SELECT ${PRODUCT_COLS}
         FROM products
         ORDER BY ${sortBy} ${sortOrder}`
    );

    return { count: result.rowCount, data: result.rows };
}


// ========================================
// ADVANCED SEARCH
// ========================================

// Combined: free-text search + field filters + sort + pagination.

export async function searchProductsAdvancedService(options = {}) {

    const {
        searchTerm,
        filters    = {},
        sortBy     = 'name',
        order      = 'ASC',
        page       = 1,
        limit      = 10,
    } = options;

    const validSortFields = ['id', 'name', 'generic_name', 'manufacturer', 'dosage_form', 'created_at'];

    if (!validSortFields.includes(sortBy)) {
        throw new AppError(
            `Invalid sort field. Allowed: ${validSortFields.join(', ')}`,
            HTTP_STATUS.BAD_REQUEST,
            'INVALID_SORT_FIELD'
        );
    }

    const sortOrder = String(order).toUpperCase();
    if (!['ASC', 'DESC'].includes(sortOrder)) {
        throw new AppError(
            'Sort order must be ASC or DESC',
            HTTP_STATUS.BAD_REQUEST,
            'INVALID_SORT_ORDER'
        );
    }

    const currentPage = Math.max(Number(page)  || 1, 1);
    const pageLimit   = Math.min(Math.max(Number(limit) || 10, 1), 100);
    const offset      = (currentPage - 1) * pageLimit;

    const conditions = [];
    const values     = [];

    // Free-text across key text columns
    if (searchTerm && String(searchTerm).trim()) {
        values.push(`%${String(searchTerm).trim()}%`);
        conditions.push(
            `(name         ILIKE $${values.length}
              OR generic_name ILIKE $${values.length}
              OR manufacturer ILIKE $${values.length}
              OR dosage_form  ILIKE $${values.length}
              OR description  ILIKE $${values.length})`
        );
    }

    // Field-level filters
    const allowedFilters = ['manufacturer', 'dosage_form', 'strength', 'pack_size'];

    for (const [field, value] of Object.entries(filters)) {
        if (!allowedFilters.includes(field)) continue;
        if (value === undefined || value === null || value === '') continue;

        values.push(`%${String(value)}%`);
        conditions.push(`${field} ILIKE $${values.length}`);
    }

    if (conditions.length === 0) {
        throw new AppError(
            'Provide a search term or at least one valid filter',
            HTTP_STATUS.BAD_REQUEST,
            'SEARCH_CRITERIA_REQUIRED'
        );
    }

    const whereClause = conditions.join(' AND ');

    const countResult = await dbPool.query(
        `SELECT COUNT(*) AS total FROM products WHERE ${whereClause}`,
        values
    );

    const totalRecords = Number(countResult.rows[0].total);
    const dataValues   = [...values, pageLimit, offset];

    const dataResult = await dbPool.query(
        // sortBy and sortOrder are validated against whitelists — safe to interpolate.
        `SELECT ${PRODUCT_COLS}
         FROM products
         WHERE ${whereClause}
         ORDER BY ${sortBy} ${sortOrder}
         LIMIT $${dataValues.length - 1}
         OFFSET $${dataValues.length}`,
        dataValues
    );

    return {
        data: dataResult.rows,
        pagination: {
            page: currentPage,
            limit: pageLimit,
            totalRecords,
            totalPages: Math.ceil(totalRecords / pageLimit),
        },
    };
}


// ========================================
// VALIDATOR HELPERS
// (called from product.validator.js)
// ========================================

export async function productExists(id) {
    const result = await dbPool.query(
        'SELECT 1 FROM products WHERE id = $1 LIMIT 1',
        [id]
    );
    return result.rowCount > 0;
}
