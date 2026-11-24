
import dbPool from "../../config/database.js";
import AppError from '../../utils/app-error.js';
import { HTTP_STATUS } from '../../utils/constants.js';

// ========================================
// CREATE OPERATIONS
// ========================================

// Create one organization
export async function createOrganizationService(data) {

    const { name, email, phone, address } = data;

    const result = await dbPool.query(
        `INSERT INTO organizations (name, email, phone, address)
         VALUES ($1, $2, $3, $4)
         RETURNING id, name, email, phone, address`,
        [name, email, phone, address]
    );

    return result.rows[0];
}


// Create multiple organizations
export async function createOrganizationsBulkService(organizations) {
    // TODO: Implement bulk creation
}


// Create organization if it does not exist
export async function createOrganizationIfNotExistsService(data) {
    // TODO: Implement
}


// ========================================
// READ OPERATIONS
// ========================================

// Get all organizations
export async function getAllOrganizationsService() {

    const result = await dbPool.query(
        `SELECT id, name, email, phone, address
         FROM organizations
         ORDER BY id ASC`
    );

    return result.rows;
}


// Get organization by ID
export async function getOrganizationByIdService(id) {

    const result = await dbPool.query(
        `SELECT id, name, email, phone, address
         FROM organizations
         WHERE id = $1`,
        [id]
    );

    if (result.rowCount === 0) {
        throw new AppError(
            `Organization with ID ${id} not found`,
            HTTP_STATUS.NOT_FOUND,
            'ORGANIZATION_NOT_FOUND'
        );
    }

    return result.rows[0];
}


// Get organization by email
export async function getOrganizationByEmailService(email) {

    const result = await dbPool.query(
        `SELECT id, name, email, phone, address
         FROM organizations
         WHERE email = $1`,
        [email]
    );

    if (result.rowCount === 0) {
        throw new AppError(
            'Organization not found',
            HTTP_STATUS.NOT_FOUND,
            'ORGANIZATION_NOT_FOUND'
        );
    }

    return result.rows[0];
}


// Get organization by name
export async function getOrganizationByNameService(name) {

    const result = await dbPool.query(
        `SELECT id, name, email, phone, address
         FROM organizations
         WHERE name = $1`,
        [name]
    );

    if (result.rowCount === 0) {
        throw new AppError(
            'Organization not found',
            HTTP_STATUS.NOT_FOUND,
            'ORGANIZATION_NOT_FOUND'
        );
    }

    return result.rows[0];
}


// Get multiple organizations by IDs
export async function getOrganizationsByIdsService(ids) {

    const result = await dbPool.query(
        `SELECT id, name, email, phone, address
         FROM organizations
         WHERE id = ANY($1::int[])`,
        [ids]
    );

    return result.rows;
}


// Get total organization count
export async function getOrganizationCountService() {

    const result = await dbPool.query(
        'SELECT COUNT(*) FROM organizations'
    );

    return Number(result.rows[0].count);
}


// ========================================
// UPDATE OPERATIONS
// ========================================

// Update organization details
export async function updateOrganizationService(id, data) {

    const allowedFields = ['name', 'email', 'phone', 'address'];

    const fields = Object.keys(data).filter(
        field => allowedFields.includes(field)
    );

    if (fields.length === 0) {
        throw new AppError(
            'No valid fields provided for update',
            HTTP_STATUS.BAD_REQUEST,
            'NO_VALID_FIELDS'
        );
    }

    const values = fields.map(field => data[field]);

    const setClause = fields.map(
        (field, index) => `${field} = $${index + 1}`
    ).join(', ');

    values.push(id);

    const result = await dbPool.query(
        `UPDATE organizations
         SET ${setClause}
         WHERE id = $${values.length}
         RETURNING id, name, email, phone, address`,
        values
    );

    if (result.rowCount === 0) {
        throw new AppError(
            `Organization with ID ${id} not found`,
            HTTP_STATUS.NOT_FOUND,
            'ORGANIZATION_NOT_FOUND'
        );
    }

    return result.rows[0];
}


// Update organization email
export async function updateOrganizationEmailService(id, email) {

    const result = await dbPool.query(
        `UPDATE organizations
         SET email = $1
         WHERE id = $2
         RETURNING id, name, email, phone, address`,
        [email, id]
    );

    if (result.rowCount === 0) {
        throw new AppError(
            `Organization with ID ${id} not found`,
            HTTP_STATUS.NOT_FOUND,
            'ORGANIZATION_NOT_FOUND'
        );
    }

    return result.rows[0];
}


// Update organization status
export async function updateOrganizationStatusService(id, status) {
    // TODO: Implement after adding the status column
}


// Update multiple organizations
export async function updateOrganizationsBulkService(updates) {
    // TODO: Implement
}


// ========================================
// DELETE OPERATIONS
// ========================================

// Delete organization permanently
export async function deleteOrganizationService(id) {

    const result = await dbPool.query(
        `DELETE FROM organizations
         WHERE id = $1
         RETURNING id, name`,
        [id]
    );

    if (result.rowCount === 0) {
        throw new AppError(
            `Organization with ID ${id} not found`,
            HTTP_STATUS.NOT_FOUND,
            'ORGANIZATION_NOT_FOUND'
        );
    }

    return result.rows[0];
}


// Delete multiple organizations
export async function deleteOrganizationsBulkService(ids) {

    const result = await dbPool.query(
        `DELETE FROM organizations
         WHERE id = ANY($1::int[])
         RETURNING id, name`,
        [ids]
    );

    return result.rows;
}


// Soft delete organization
export async function softDeleteOrganizationService(id) {
    // TODO: Implement after adding the deleted_at column
}


// Restore soft-deleted organization
export async function restoreOrganizationService(id) {
    // TODO: Implement after adding the deleted_at column
}


// ========================================
// SEARCH OPERATIONS
// ========================================

// Search organizations
export async function searchOrganizationsService(searchTerm, options = {}) {

    if (typeof searchTerm !== 'string' || !searchTerm.trim()) {
        throw new AppError(
            'Search term must be a non-empty string',
            HTTP_STATUS.BAD_REQUEST,
            'INVALID_SEARCH_TERM'
        );
    }

    const limit = Math.min(Math.max(Number(options.limit) || 10, 1), 100);
    const offset = Math.max(Number(options.offset) || 0, 0);

    const pattern = `%${searchTerm.trim()}%`;

    const result = await dbPool.query(
        `SELECT id, name, email, phone, address
         FROM organizations
         WHERE name ILIKE $1
            OR email ILIKE $1
            OR phone ILIKE $1
            OR address ILIKE $1
         ORDER BY name ASC
         LIMIT $2 OFFSET $3`,
        [pattern, limit, offset]
    );

    return {
        count: result.rowCount,
        data: result.rows
    };
}


// Filter organizations
export async function filterOrganizationsService(filters, options = {}) {

    if (!filters || typeof filters !== 'object' || Array.isArray(filters)) {
        throw new AppError(
            'Filters must be an object',
            HTTP_STATUS.BAD_REQUEST,
            'INVALID_FILTERS'
        );
    }

    const allowedFields = ['name', 'email', 'phone', 'address'];

    const conditions = [];
    const values = [];

    for (const [field, value] of Object.entries(filters)) {

        if (!allowedFields.includes(field)) continue;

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

    const limit = Math.min(Math.max(Number(options.limit) || 10, 1), 100);
    const offset = Math.max(Number(options.offset) || 0, 0);

    const whereClause = conditions.join(' AND ');

    values.push(limit, offset);

    const result = await dbPool.query(
        `SELECT id, name, email, phone, address
         FROM organizations
         WHERE ${whereClause}
         ORDER BY name ASC
         LIMIT $${values.length - 1}
         OFFSET $${values.length}`,
        values
    );

    return {
        count: result.rowCount,
        data: result.rows
    };
}


// ========================================
// PAGINATION
// ========================================

export async function getOrganizationsPaginatedService(options = {}) {

    const page = Math.max(Number(options.page) || 1, 1);
    const limit = Math.min(Math.max(Number(options.limit) || 10, 1), 100);

    const offset = (page - 1) * limit;

    const [dataResult, countResult] = await Promise.all([

        dbPool.query(
            `SELECT id, name, email, phone, address
             FROM organizations
             ORDER BY id ASC
             LIMIT $1 OFFSET $2`,
            [limit, offset]
        ),

        dbPool.query(
            'SELECT COUNT(*) AS total FROM organizations'
        )

    ]);

    const totalRecords = Number(countResult.rows[0].total);

    return {
        data: dataResult.rows,
        pagination: {
            page,
            limit,
            totalRecords,
            totalPages: Math.ceil(totalRecords / limit)
        }
    };
}


// ========================================
// SORTING
// ========================================

export async function getOrganizationsSortedService(sortBy, order) {

    const validFields = ['id', 'name', 'email', 'phone', 'address'];

    if (!validFields.includes(sortBy)) {
        throw new AppError(
            'Invalid sorting field',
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
        `SELECT id, name, email, phone, address
         FROM organizations
         ORDER BY ${sortBy} ${sortOrder}`
    );

    return {
        count: result.rowCount,
        data: result.rows
    };
}


// ========================================
// ADVANCED SEARCH
// ========================================

export async function searchOrganizationsAdvancedService(options = {}) {

    const {
        searchTerm,
        filters = {},
        sortBy = 'name',
        order = 'ASC',
        page = 1,
        limit = 10
    } = options;

    const allowedFields = ['name', 'email', 'phone', 'address'];

    if (!filters || typeof filters !== 'object' || Array.isArray(filters)) {
        throw new AppError(
            'Filters must be an object',
            HTTP_STATUS.BAD_REQUEST,
            'INVALID_FILTERS'
        );
    }

    if (!['id', ...allowedFields].includes(sortBy)) {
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

    const currentPage = Math.max(Number(page) || 1, 1);
    const pageLimit = Math.min(Math.max(Number(limit) || 10, 1), 100);
    const offset = (currentPage - 1) * pageLimit;

    const conditions = [];
    const values = [];

    if (searchTerm && String(searchTerm).trim()) {

        values.push(`%${String(searchTerm).trim()}%`);

        conditions.push(
            `(name ILIKE $${values.length}
              OR email ILIKE $${values.length}
              OR phone ILIKE $${values.length}
              OR address ILIKE $${values.length})`
        );
    }

    for (const [field, value] of Object.entries(filters)) {

        if (!allowedFields.includes(field)) continue;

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
        `SELECT COUNT(*) AS total
         FROM organizations
         WHERE ${whereClause}`,
        values
    );

    const totalRecords = Number(countResult.rows[0].total);

    const dataValues = [...values, pageLimit, offset];

    const dataResult = await dbPool.query(
        `SELECT id, name, email, phone, address
         FROM organizations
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
            totalPages: Math.ceil(totalRecords / pageLimit)
        }
    };
}


// ========================================
// ADDITIONAL FILTERS
// ========================================

export async function getOrganizationsByStatusService(status) {
    // TODO: Implement after adding the status column
}

export async function getOrganizationsByTypeService(type) {
    // TODO: Implement after adding the type column
}

export async function getOrganizationsByLocationService(location) {
    // TODO: Implement after adding the location column
}

export async function getRecentOrganizationsService(limit = 10) {
    // TODO: Implement after adding created_at
}


// ========================================
// UTILITY OPERATIONS
// ========================================

export async function organizationExistsService(id) {

    const result = await dbPool.query(
        'SELECT 1 FROM organizations WHERE id = $1 LIMIT 1',
        [id]
    );

    return result.rowCount > 0;
}


export async function organizationEmailExistsService(email) {

    const result = await dbPool.query(
        'SELECT 1 FROM organizations WHERE LOWER(email) = LOWER($1) LIMIT 1',
        [email]
    );

    return result.rowCount > 0;
}


export async function organizationNameExistsService(name) {

    const result = await dbPool.query(
        'SELECT 1 FROM organizations WHERE LOWER(name) = LOWER($1) LIMIT 1',
        [name]
    );

    return result.rowCount > 0;
}


export async function getOrganizationStatisticsService() {
    // TODO: Implement
}


// ========================================
// VALIDATOR HELPERS
// ========================================

export async function organizationExists(id) {

    const result = await dbPool.query(
        'SELECT 1 FROM organizations WHERE id = $1 LIMIT 1',
        [id]
    );

    return result.rowCount > 0;
}


export async function isEmailTaken(email, excludeId = null) {

    const result = await dbPool.query(
        `SELECT 1
         FROM organizations
         WHERE LOWER(email) = LOWER($1)
           AND ($2::int IS NULL OR id <> $2::int)
         LIMIT 1`,
        [email, excludeId]
    );

    return result.rowCount > 0;
}


export async function isPhoneTaken(phone, excludeId = null) {

    const result = await dbPool.query(
        `SELECT 1
         FROM organizations
         WHERE phone = $1
           AND ($2::int IS NULL OR id <> $2::int)
         LIMIT 1`,
        [phone, excludeId]
    );

    return result.rowCount > 0;
}
