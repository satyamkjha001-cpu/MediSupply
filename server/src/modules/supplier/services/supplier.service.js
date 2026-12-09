import dbPool from '../../../config/database.js';
import AppError from '../../../utils/app-error.js';
import { HTTP_STATUS } from '../../../utils/constants.js';
import { recordVerificationAudit } from '../../shared/organizations/services/verification-audit.service.js';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const SUPPLIER_COLUMNS = `
    o.id,
    o.name,
    o.email,
    o.phone,
    o.address,
    ov.id AS verification_id,
    ov.role_type,
    ov.status AS verification_status,
    ov.submitted_at,
    ov.reviewed_at,
    ov.rejection_reason,
    o.created_at,
    o.updated_at
`;

const SUPPLIER_PRODUCT_COLUMNS = `
    sp.id,
    sp.supplier_organization_id,
    sp.product_id,
    p.name AS product_name,
    p.generic_name,
    p.manufacturer,
    p.strength,
    p.dosage_form,
    p.pack_size,
    sp.supplier_sku,
    sp.price,
    sp.currency,
    sp.minimum_order_quantity,
    sp.available_quantity,
    sp.is_available,
    sp.created_at,
    sp.updated_at
`;

const ALLOWED_UPDATE_FIELDS = ['name', 'email', 'phone', 'address'];
const ALLOWED_SUPPLIER_PRODUCT_UPDATE_FIELDS = [
    'supplier_sku',
    'price',
    'currency',
    'minimum_order_quantity',
    'available_quantity',
    'is_available'
];

const SORT_COLUMN_MAP = {
    id: 'o.id',
    name: 'o.name',
    email: 'o.email',
    status: 'ov.status',
    created_at: 'o.created_at',
    updated_at: 'o.updated_at'
};

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

const PG_UNIQUE_VIOLATION = '23505';
const PG_FOREIGN_KEY_VIOLATION = '23503';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const getPagination = (options = {}) => {
    const page = Math.max(1, parseInt(options.page, 10) || DEFAULT_PAGE);
    const limit = Math.min(
        MAX_LIMIT,
        Math.max(1, parseInt(options.limit, 10) || DEFAULT_LIMIT)
    );
    return { page, limit, offset: (page - 1) * limit };
};

const escapeLikePattern = (value) =>
    String(value).replace(/[\\%_]/g, '\\$&');

const buildOrderByClause = (sortBy = 'id', order = 'ASC') => {
    const column = SORT_COLUMN_MAP[sortBy];
    if (!column) {
        throw new AppError(
            `Invalid sorting field. Allowed: ${Object.keys(SORT_COLUMN_MAP).join(', ')}`,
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

    return sortBy === 'id'
        ? `ORDER BY o.id ${sortOrder}`
        : `ORDER BY ${column} ${sortOrder}, o.id ASC`;
};

const supplierNotFoundError = (id) =>
    new AppError(
        `Supplier with ID ${id} not found`,
        HTTP_STATUS.NOT_FOUND,
        'SUPPLIER_NOT_FOUND'
    );

// ---------------------------------------------------------------------------
// Supplier CRUD
// ---------------------------------------------------------------------------

/**
 * Registers a supplier.
 * - If `organization_id` is provided, attaches the 'supplier' role in
 *   organization_verifications to that existing organization.
 * - Otherwise, creates a new organization and its 'supplier' verification
 *   record inside a single transaction.
 */
export async function createSupplierService(data, userId) {
    const client = await dbPool.connect();

    try {
        await client.query('BEGIN');

        let organizationId = data.organization_id;

        if (organizationId) {
            const orgCheck = await client.query(
                'SELECT id FROM organizations WHERE id = $1 LIMIT 1',
                [organizationId]
            );

            if (orgCheck.rowCount === 0) {
                throw new AppError(
                    `Organization with ID ${organizationId} not found`,
                    HTTP_STATUS.NOT_FOUND,
                    'ORGANIZATION_NOT_FOUND'
                );
            }

            // Repeat the membership check inside the transaction so a stale
            // route-layer authorization result cannot authorize attachment.
            const membership = await client.query(
                `SELECT membership_role
                 FROM organization_members
                 WHERE organization_id = $1
                   AND user_id = $2
                   AND status = 'active'
                 FOR UPDATE`,
                [organizationId, userId]
            );
            if (
                !membership.rows[0] ||
                !['owner', 'admin'].includes(membership.rows[0].membership_role)
            ) {
                throw new AppError(
                    'An active organization owner or admin membership is required.',
                    HTTP_STATUS.NOT_FOUND,
                    'ORGANIZATION_NOT_FOUND'
                );
            }
        } else {
            const { name, email, phone = null, address = null } = data;
            const orgResult = await client.query(
                `INSERT INTO organizations (name, email, phone, address)
                 VALUES ($1, $2, $3, $4)
                 RETURNING id`,
                [name, email, phone, address]
            );
            organizationId = orgResult.rows[0].id;

            await client.query(
                `INSERT INTO organization_members
                    (organization_id, user_id, membership_role, status)
                 VALUES ($1, $2, 'owner', 'active')`,
                [organizationId, userId]
            );
        }

        const verificationResult = await client.query(
            `INSERT INTO organization_verifications (organization_id, role_type, status)
             VALUES ($1, 'supplier', 'pending')
             RETURNING id, role_type, status`,
            [organizationId]
        );
        const verification = verificationResult.rows[0];
        await recordVerificationAudit(client, {
            actorUserId: userId,
            organizationId,
            verificationId: verification.id,
            action: 'organization_verification.submitted',
            newValues: {
                role_type: verification.role_type,
                status: verification.status
            }
        });

        const supplierResult = await client.query(
            `SELECT ${SUPPLIER_COLUMNS}
             FROM organizations o
             INNER JOIN organization_verifications ov
                ON ov.organization_id = o.id AND ov.role_type = 'supplier'
             WHERE o.id = $1`,
            [organizationId]
        );

        await client.query('COMMIT');
        return supplierResult.rows[0];
    } catch (error) {
        await client.query('ROLLBACK');

        if (error.code === PG_UNIQUE_VIOLATION) {
            const isRoleDuplicate =
                error.constraint === 'organization_verifications_organization_id_role_type_key';

            throw new AppError(
                isRoleDuplicate
                    ? 'This organization is already registered as a supplier'
                    : 'An organization with this email already exists',
                HTTP_STATUS.CONFLICT,
                isRoleDuplicate ? 'SUPPLIER_ALREADY_EXISTS' : 'ORGANIZATION_EMAIL_EXISTS'
            );
        }

        throw error;
    } finally {
        client.release();
    }
}

export async function getAllSuppliersService() {
    const result = await dbPool.query(
        `SELECT ${SUPPLIER_COLUMNS}
         FROM organizations o
         INNER JOIN organization_verifications ov
            ON ov.organization_id = o.id
           AND ov.role_type = 'supplier'
           AND ov.status = 'approved'
         ORDER BY o.id ASC`
    );

    return result.rows;
}

export async function getSupplierByIdService(id, { includeUnverified = false } = {}) {
    const result = await dbPool.query(
        `SELECT ${SUPPLIER_COLUMNS}
         FROM organizations o
         INNER JOIN organization_verifications ov
            ON ov.organization_id = o.id AND ov.role_type = 'supplier'
         WHERE o.id = $1
           ${includeUnverified ? '' : "AND ov.status = 'approved'"}`,
        [id]
    );

    if (result.rowCount === 0) {
        throw supplierNotFoundError(id);
    }

    return result.rows[0];
}

export async function updateSupplierService(id, data = {}) {
    const exists = await supplierExists(id);
    if (!exists) {
        throw supplierNotFoundError(id);
    }

    const fields = Object.keys(data).filter(
        (field) => ALLOWED_UPDATE_FIELDS.includes(field) && data[field] !== undefined
    );

    if (fields.length === 0) {
        throw new AppError(
            'No valid fields provided for update',
            HTTP_STATUS.BAD_REQUEST,
            'NO_VALID_UPDATE_FIELDS'
        );
    }

    const setClauses = fields.map((field, index) => `${field} = $${index + 1}`);
    const values = fields.map((field) => data[field]);
    values.push(id);

    try {
        await dbPool.query(
            `UPDATE organizations
             SET ${setClauses.join(', ')},
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $${values.length}`,
            values
        );

        return getSupplierByIdService(id, { includeUnverified: true });
    } catch (error) {
        if (error.code === PG_UNIQUE_VIOLATION) {
            throw new AppError(
                'An organization with this email already exists',
                HTTP_STATUS.CONFLICT,
                'SUPPLIER_EMAIL_EXISTS'
            );
        }
        throw error;
    }
}

/**
 * Removes the 'supplier' role registration from organization_verifications.
 * Keeps the underlying organization intact (e.g., if it is also a buyer).
 * Blocked if the supplier still has active product listings, quotations, or invitations.
 */
export async function deleteSupplierService(id) {
    const client = await dbPool.connect();

    try {
        await client.query('BEGIN');

        // Lock the organization while checking its supplier registration.
        const supplierResult = await client.query(
            `SELECT ov.id
             FROM organizations o
             INNER JOIN organization_verifications ov
                ON ov.organization_id = o.id
             WHERE o.id = $1
               AND ov.role_type = 'supplier'
             FOR UPDATE OF o, ov`,
            [id]
        );

        if (supplierResult.rowCount === 0) {
            throw supplierNotFoundError(id);
        }

        // Check associated supplier product listings.
        const listingsResult = await client.query(
            `SELECT COUNT(*) AS count
             FROM supplier_products
             WHERE supplier_organization_id = $1`,
            [id]
        );

        // Check associated quotations.
        const quotationsResult = await client.query(
            `SELECT COUNT(*) AS count
             FROM quotations
             WHERE supplier_organization_id = $1`,
            [id]
        );

        // Check associated RFQ invitations.
        const invitationsResult = await client.query(
            `SELECT COUNT(*) AS count
             FROM rfq_invitations
             WHERE supplier_organization_id = $1`,
            [id]
        );

        const hasDependencies =
            Number(listingsResult.rows[0].count) > 0 ||
            Number(quotationsResult.rows[0].count) > 0 ||
            Number(invitationsResult.rows[0].count) > 0;

        if (hasDependencies) {
            throw new AppError(
                'Cannot delete supplier because associated product listings, quotations, or RFQ invitations exist',
                HTTP_STATUS.CONFLICT,
                'SUPPLIER_IN_USE'
            );
        }

        const deleteResult = await client.query(
            `DELETE FROM organization_verifications
             WHERE organization_id = $1
               AND role_type = 'supplier'
             RETURNING id, organization_id, role_type`,
            [id]
        );

        if (deleteResult.rowCount === 0) {
            throw supplierNotFoundError(id);
        }

        await client.query('COMMIT');

        return deleteResult.rows[0];

    } catch (error) {
        await client.query('ROLLBACK');

        if (error.code === PG_FOREIGN_KEY_VIOLATION) {
            throw new AppError(
                'Cannot delete supplier because related records exist',
                HTTP_STATUS.CONFLICT,
                'SUPPLIER_IN_USE'
            );
        }

        throw error;

    } finally {
        client.release();
    }
}

// ---------------------------------------------------------------------------
// Search, Filter, Pagination, Sort, Count
// ---------------------------------------------------------------------------

export async function searchSuppliersService(searchTerm, options = {}) {
    if (typeof searchTerm !== 'string' || !searchTerm.trim()) {
        throw new AppError(
            'Search term "q" must be a non-empty string',
            HTTP_STATUS.BAD_REQUEST,
            'MISSING_SEARCH_TERM'
        );
    }

    const { page, limit, offset } = getPagination(options);
    const pattern = `%${escapeLikePattern(searchTerm.trim())}%`;

    const [dataResult, countResult] = await Promise.all([
        dbPool.query(
            `SELECT ${SUPPLIER_COLUMNS}
             FROM organizations o
             INNER JOIN organization_verifications ov
                ON ov.organization_id = o.id AND ov.role_type = 'supplier'
             WHERE ov.status = 'approved'
               AND (o.name ILIKE $1
                OR o.email ILIKE $1
                OR o.phone ILIKE $1
                OR o.address ILIKE $1)
             ORDER BY o.id ASC
             LIMIT $2 OFFSET $3`,
            [pattern, limit, offset]
        ),
        dbPool.query(
            `SELECT COUNT(*) AS total
             FROM organizations o
             INNER JOIN organization_verifications ov
                ON ov.organization_id = o.id AND ov.role_type = 'supplier'
             WHERE ov.status = 'approved'
               AND (o.name ILIKE $1
                OR o.email ILIKE $1
                OR o.phone ILIKE $1
                OR o.address ILIKE $1)`,
            [pattern]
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

export async function filterSuppliersService(filters = {}, options = {}) {
    const { page, limit, offset } = getPagination(options);

    const conditions = [];
    const values = [];

    const filterMap = {
        name: { col: 'o.name', exact: false },
        email: { col: 'o.email', exact: false },
        status: { col: 'ov.status', exact: true }
    };

    for (const [field, value] of Object.entries(filters)) {
        const config = filterMap[field];
        if (!config || value === undefined || value === null || String(value).trim() === '') {
            continue;
        }

        const trimmed = String(value).trim();
        if (config.exact) {
            values.push(trimmed.toLowerCase());
            conditions.push(`${config.col} = $${values.length}`);
        } else {
            values.push(`%${escapeLikePattern(trimmed)}%`);
            conditions.push(`${config.col} ILIKE $${values.length}`);
        }
    }

    if (conditions.length === 0) {
        throw new AppError(
            'At least one valid filter (name, email, status) is required',
            HTTP_STATUS.BAD_REQUEST,
            'NO_VALID_FILTERS'
        );
    }

    const whereClause = `WHERE ov.status = 'approved' AND ${conditions.join(' AND ')}`;
    const dataValues = [...values, limit, offset];

    const [dataResult, countResult] = await Promise.all([
        dbPool.query(
            `SELECT ${SUPPLIER_COLUMNS}
             FROM organizations o
             INNER JOIN organization_verifications ov
                ON ov.organization_id = o.id AND ov.role_type = 'supplier'
             ${whereClause}
             ORDER BY o.id ASC
             LIMIT $${dataValues.length - 1}
             OFFSET $${dataValues.length}`,
            dataValues
        ),
        dbPool.query(
            `SELECT COUNT(*) AS total
             FROM organizations o
             INNER JOIN organization_verifications ov
                ON ov.organization_id = o.id AND ov.role_type = 'supplier'
             ${whereClause}`,
            values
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

export async function getSuppliersPaginatedService(options = {}) {
    const { page, limit, offset } = getPagination(options);

    const [dataResult, countResult] = await Promise.all([
        dbPool.query(
            `SELECT ${SUPPLIER_COLUMNS}
             FROM organizations o
             INNER JOIN organization_verifications ov
                ON ov.organization_id = o.id AND ov.role_type = 'supplier'
             WHERE ov.status = 'approved'
             ORDER BY o.id ASC
             LIMIT $1 OFFSET $2`,
            [limit, offset]
        ),
        dbPool.query(
            `SELECT COUNT(*) AS total
             FROM organization_verifications
             WHERE role_type = 'supplier'
               AND status = 'approved'`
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

export async function getSuppliersSortedService(sortBy = 'id', order = 'ASC') {
    const orderByClause = buildOrderByClause(sortBy, order);

    const result = await dbPool.query(
        `SELECT ${SUPPLIER_COLUMNS}
         FROM organizations o
         INNER JOIN organization_verifications ov
            ON ov.organization_id = o.id
           AND ov.role_type = 'supplier'
           AND ov.status = 'approved'
         ${orderByClause}`
    );

    return result.rows;
}

export async function searchSuppliersAdvancedService(options = {}) {
    const {
        searchTerm,
        status,
        sortBy = 'id',
        order = 'ASC'
    } = options;

    const { page, limit, offset } = getPagination(options);
    const orderByClause = buildOrderByClause(sortBy, order);

    const conditions = ["ov.status = 'approved'"];
    const values = [];

    if (searchTerm && String(searchTerm).trim() !== '') {
        values.push(`%${escapeLikePattern(String(searchTerm).trim())}%`);
        conditions.push(
            `(o.name ILIKE $${values.length}
              OR o.email ILIKE $${values.length}
              OR o.phone ILIKE $${values.length}
              OR o.address ILIKE $${values.length})`
        );
    }

    if (status && String(status).trim() !== '') {
        values.push(String(status).trim().toLowerCase());
        conditions.push(`ov.status = $${values.length}`);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const dataValues = [...values, limit, offset];

    const [dataResult, countResult] = await Promise.all([
        dbPool.query(
            `SELECT ${SUPPLIER_COLUMNS}
             FROM organizations o
             INNER JOIN organization_verifications ov
                ON ov.organization_id = o.id AND ov.role_type = 'supplier'
             ${whereClause}
             ${orderByClause}
             LIMIT $${dataValues.length - 1}
             OFFSET $${dataValues.length}`,
            dataValues
        ),
        dbPool.query(
            `SELECT COUNT(*) AS total
             FROM organizations o
             INNER JOIN organization_verifications ov
                ON ov.organization_id = o.id AND ov.role_type = 'supplier'
             ${whereClause}`,
            values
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

export async function getSuppliersCountService() {
    const result = await dbPool.query(
        `SELECT COUNT(*) AS total
         FROM organization_verifications
         WHERE role_type = 'supplier'
           AND status = 'approved'`
    );

    return Number(result.rows[0].total);
}

// ---------------------------------------------------------------------------
// Supplier Products (supplier_products table)
// ---------------------------------------------------------------------------

export async function addSupplierProductService(supplierOrgId, data) {
    const exists = await supplierExists(supplierOrgId);
    if (!exists) {
        throw supplierNotFoundError(supplierOrgId);
    }

    const {
        product_id,
        supplier_sku = null,
        price = null,
        currency = 'INR',
        minimum_order_quantity = null,
        available_quantity = null,
        is_available = true
    } = data;

    try {
        const insertResult = await dbPool.query(
            `INSERT INTO supplier_products (
                supplier_organization_id,
                product_id,
                supplier_sku,
                price,
                currency,
                minimum_order_quantity,
                available_quantity,
                is_available
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING id`,
            [
                supplierOrgId,
                product_id,
                supplier_sku,
                price,
                currency,
                minimum_order_quantity,
                available_quantity,
                is_available
            ]
        );

        const listingResult = await dbPool.query(
            `SELECT ${SUPPLIER_PRODUCT_COLUMNS}
             FROM supplier_products sp
             INNER JOIN products p ON p.id = sp.product_id
             WHERE sp.id = $1`,
            [insertResult.rows[0].id]
        );

        return listingResult.rows[0];
    } catch (error) {
        if (error.code === PG_UNIQUE_VIOLATION) {
            throw new AppError(
                'This supplier already has a listing for this product',
                HTTP_STATUS.CONFLICT,
                'SUPPLIER_PRODUCT_ALREADY_EXISTS'
            );
        }
        if (error.code === PG_FOREIGN_KEY_VIOLATION) {
            throw new AppError(
                `Product with ID ${product_id} does not exist`,
                HTTP_STATUS.NOT_FOUND,
                'PRODUCT_NOT_FOUND'
            );
        }
        throw error;
    }
}

export async function getSupplierProductsService(supplierOrgId, options = {}) {
    const exists = await supplierExists(supplierOrgId);
    if (!exists) {
        throw supplierNotFoundError(supplierOrgId);
    }

    const { page, limit, offset } = getPagination(options);

    const [dataResult, countResult] = await Promise.all([
        dbPool.query(
            `SELECT ${SUPPLIER_PRODUCT_COLUMNS}
             FROM supplier_products sp
             INNER JOIN products p ON p.id = sp.product_id
             WHERE sp.supplier_organization_id = $1
             ORDER BY sp.id ASC
             LIMIT $2 OFFSET $3`,
            [supplierOrgId, limit, offset]
        ),
        dbPool.query(
            `SELECT COUNT(*) AS total
             FROM supplier_products
             WHERE supplier_organization_id = $1`,
            [supplierOrgId]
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

export async function updateSupplierProductService(supplierOrgId, productId, data = {}) {
    const fields = Object.keys(data).filter(
        (field) =>
            ALLOWED_SUPPLIER_PRODUCT_UPDATE_FIELDS.includes(field) &&
            data[field] !== undefined
    );

    if (fields.length === 0) {
        throw new AppError(
            'No valid fields provided for update',
            HTTP_STATUS.BAD_REQUEST,
            'NO_VALID_UPDATE_FIELDS'
        );
    }

    const setClauses = fields.map((field, index) => `${field} = $${index + 1}`);
    const values = fields.map((field) => data[field]);
    values.push(supplierOrgId, productId);

    const updateResult = await dbPool.query(
        `UPDATE supplier_products
         SET ${setClauses.join(', ')},
             updated_at = CURRENT_TIMESTAMP
         WHERE supplier_organization_id = $${values.length - 1}
           AND product_id = $${values.length}
         RETURNING id`,
        values
    );

    if (updateResult.rowCount === 0) {
        throw new AppError(
            `Product listing for supplier ${supplierOrgId} and product ${productId} not found`,
            HTTP_STATUS.NOT_FOUND,
            'SUPPLIER_PRODUCT_NOT_FOUND'
        );
    }

    const listingResult = await dbPool.query(
        `SELECT ${SUPPLIER_PRODUCT_COLUMNS}
         FROM supplier_products sp
         INNER JOIN products p ON p.id = sp.product_id
         WHERE sp.id = $1`,
        [updateResult.rows[0].id]
    );

    return listingResult.rows[0];
}

export async function deleteSupplierProductService(supplierOrgId, productId) {
    const result = await dbPool.query(
        `DELETE FROM supplier_products
         WHERE supplier_organization_id = $1 AND product_id = $2
         RETURNING id, supplier_organization_id, product_id`,
        [supplierOrgId, productId]
    );

    if (result.rowCount === 0) {
        throw new AppError(
            `Product listing for supplier ${supplierOrgId} and product ${productId} not found`,
            HTTP_STATUS.NOT_FOUND,
            'SUPPLIER_PRODUCT_NOT_FOUND'
        );
    }

    return result.rows[0];
}

// ---------------------------------------------------------------------------
// Validator Helper
// ---------------------------------------------------------------------------

export async function supplierExists(id) {
    const result = await dbPool.query(
        `SELECT 1
         FROM organization_verifications
         WHERE organization_id = $1 AND role_type = 'supplier'
         LIMIT 1`,
        [id]
    );
    return result.rowCount > 0;
}
