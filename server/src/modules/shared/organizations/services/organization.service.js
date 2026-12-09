
import dbPool from "../../../../config/database.js";
import AppError from "../../../../utils/app-error.js";
import { HTTP_STATUS } from "../../../../utils/constants.js";
import { recordVerificationAudit } from "./verification-audit.service.js";

// ========================================
// CONSTANTS
// ========================================

const ORGANIZATION_FIELDS = ["name", "email", "phone", "address"];

const SORTABLE_FIELDS = [
    "id",
    "name",
    "email",
    "phone",
    "address",
    "created_at",
    "updated_at"
];

const COLUMNS = `
    id,
    name,
    email,
    phone,
    address,
    created_at,
    updated_at
`;

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;
const MAX_BULK_SIZE = 1000;
const MAX_BIGINT = 9223372036854775807n;

// ========================================
// ERROR HELPERS
// ========================================

function badRequest(message, code = "BAD_REQUEST") {
    return new AppError(
        message,
        HTTP_STATUS.BAD_REQUEST,
        code
    );
}

function notFound(message = "Organization not found") {
    return new AppError(
        message,
        HTTP_STATUS.NOT_FOUND,
        "ORGANIZATION_NOT_FOUND"
    );
}

function conflict(message, code = "ORGANIZATION_CONFLICT") {
    return new AppError(message, 409, code);
}

function throwNotFound(id) {
    throw notFound(`Organization with ID ${id} not found`);
}

function handleDatabaseError(error) {
    if (error.code === "23505") {
        throw conflict(
            "An organization with this email already exists.",
            "ORGANIZATION_EMAIL_ALREADY_EXISTS"
        );
    }

    throw error;
}

// ========================================
// VALIDATION HELPERS
// ========================================

// PostgreSQL BIGINT IDs must remain strings in JavaScript.
// Do not convert them to Number.

function parseId(id) {
    const value = String(id);

    if (!/^[1-9]\d*$/.test(value)) {
        throw badRequest(
            "Organization ID must be a positive integer.",
            "INVALID_ORGANIZATION_ID"
        );
    }

    if (BigInt(value) > MAX_BIGINT) {
        throw badRequest(
            "Organization ID exceeds the PostgreSQL BIGINT limit.",
            "INVALID_ORGANIZATION_ID"
        );
    }

    return value;
}

function parseIds(ids) {
    if (!Array.isArray(ids)) {
        throw badRequest(
            "Organization IDs must be an array.",
            "INVALID_ORGANIZATION_IDS"
        );
    }

    if (ids.length > MAX_BULK_SIZE) {
        throw badRequest(
            `A maximum of ${MAX_BULK_SIZE} organization IDs is allowed.`,
            "BULK_LIMIT_EXCEEDED"
        );
    }

    return ids.map(parseId);
}

function validatePagination(page = 1, limit = DEFAULT_LIMIT) {
    const currentPage = Number(page);
    const pageLimit = Number(limit);

    if (
        !Number.isSafeInteger(currentPage) ||
        currentPage < 1
    ) {
        throw badRequest(
            "Page must be a positive integer.",
            "INVALID_PAGE"
        );
    }

    if (
        !Number.isSafeInteger(pageLimit) ||
        pageLimit < 1 ||
        pageLimit > MAX_LIMIT
    ) {
        throw badRequest(
            `Limit must be between 1 and ${MAX_LIMIT}.`,
            "INVALID_LIMIT"
        );
    }

    const offset = (currentPage - 1) * pageLimit;

    if (!Number.isSafeInteger(offset)) {
        throw badRequest(
            "Pagination offset is too large.",
            "INVALID_OFFSET"
        );
    }

    return {
        page: currentPage,
        limit: pageLimit,
        offset
    };
}

function validateSort(sortBy = "name", order = "ASC") {
    if (!SORTABLE_FIELDS.includes(sortBy)) {
        throw badRequest(
            "Invalid sorting field.",
            "INVALID_SORT_FIELD"
        );
    }

    const sortOrder = String(order).toUpperCase();

    if (!["ASC", "DESC"].includes(sortOrder)) {
        throw badRequest(
            "Sort order must be ASC or DESC.",
            "INVALID_SORT_ORDER"
        );
    }

    return { sortBy, sortOrder };
}

function escapeLikeValue(value) {
    return String(value).replace(/[\\%_]/g, "\\$&");
}

function validateSearchTerm(searchTerm) {
    if (
        typeof searchTerm !== "string" ||
        !searchTerm.trim()
    ) {
        throw badRequest(
            "Search term must be a non-empty string.",
            "INVALID_SEARCH_TERM"
        );
    }

    return `%${escapeLikeValue(searchTerm.trim())}%`;
}

function validateFilters(filters = {}) {
    if (
        !filters ||
        typeof filters !== "object" ||
        Array.isArray(filters)
    ) {
        throw badRequest(
            "Filters must be an object.",
            "INVALID_FILTERS"
        );
    }

    const conditions = [];
    const values = [];

    for (const [field, value] of Object.entries(filters)) {
        if (!ORGANIZATION_FIELDS.includes(field)) {
            throw badRequest(
                `Invalid filter field: ${field}`,
                "INVALID_FILTER_FIELD"
            );
        }

        if (
            value === undefined ||
            value === null ||
            value === ""
        ) {
            continue;
        }

        if (typeof value !== "string") {
            throw badRequest(
                `Filter "${field}" must be a string.`,
                "INVALID_FILTER_VALUE"
            );
        }

        values.push(
            `%${escapeLikeValue(value.trim())}%`
        );

        conditions.push(
            `${field} ILIKE $${values.length}`
        );
    }

    return { conditions, values };
}

// ========================================
// SHARED QUERY HELPER
// ========================================

async function getFilteredOrganizations({
    conditions = [],
    values = [],
    page = 1,
    limit = DEFAULT_LIMIT,
    sortBy = "name",
    order = "ASC"
}) {
    const pagination = validatePagination(page, limit);
    const sorting = validateSort(sortBy, order);

    const whereClause = conditions.length
        ? `WHERE ${conditions.join(" AND ")}`
        : "";

    const countResult = await dbPool.query(
        `SELECT COUNT(*) AS total
         FROM organizations
         ${whereClause}`,
        values
    );

    const totalRecords = Number(countResult.rows[0].total);

    const dataValues = [
        ...values,
        pagination.limit,
        pagination.offset
    ];

    const dataResult = await dbPool.query(
        `SELECT ${COLUMNS}
         FROM organizations
         ${whereClause}
         ORDER BY ${sorting.sortBy} ${sorting.sortOrder}, id ASC
         LIMIT $${values.length + 1}
         OFFSET $${values.length + 2}`,
        dataValues
    );

    return {
        count: totalRecords,
        data: dataResult.rows,
        pagination: {
            page: pagination.page,
            limit: pagination.limit,
            totalRecords,
            totalPages: Math.ceil(
                totalRecords / pagination.limit
            )
        }
    };
}

// ========================================
// CREATE OPERATIONS
// ========================================

export async function createOrganizationService(data, userId) {
    const {
        name,
        email,
        phone = null,
        address = null
    } = data;

    const client = await dbPool.connect();

    try {
        await client.query("BEGIN");

        const result = await client.query(
            `INSERT INTO organizations
                (name, email, phone, address)
             VALUES ($1, $2, $3, $4)
             RETURNING ${COLUMNS}`,
            [
                name,
                email,
                phone,
                address
            ]
        );

        const organization = result.rows[0];
        await client.query(
            `INSERT INTO organization_members
                (organization_id, user_id, membership_role, status)
             VALUES ($1, $2, 'owner', 'active')`,
            [organization.id, userId]
        );
        const verificationResult = await client.query(
            `INSERT INTO organization_verifications
                (organization_id, role_type, status)
             VALUES ($1, 'buyer', 'pending')
             RETURNING id, role_type, status`,
            [organization.id]
        );
        const verification = verificationResult.rows[0];

        await recordVerificationAudit(client, {
            actorUserId: userId,
            organizationId: organization.id,
            verificationId: verification.id,
            action: "organization_verification.submitted",
            newValues: {
                role_type: "buyer",
                status: "pending"
            }
        });

        await client.query("COMMIT");

        return organization;
    } catch (error) {
        await client.query("ROLLBACK");
        handleDatabaseError(error);
    } finally {
        client.release();
    }
}

export async function createOrganizationsBulkService(organizations) {
    if (
        !Array.isArray(organizations) ||
        organizations.length === 0
    ) {
        throw badRequest(
            "A non-empty organizations array is required.",
            "INVALID_ORGANIZATIONS"
        );
    }

    if (organizations.length > MAX_BULK_SIZE) {
        throw badRequest(
            `A maximum of ${MAX_BULK_SIZE} organizations can be created at once.`,
            "BULK_LIMIT_EXCEEDED"
        );
    }

    const values = [];

    const placeholders = organizations.map((organization, index) => {
        const {
            name,
            email,
            phone = null,
            address = null
        } = organization;

        const position = index * 4;

        values.push(name, email, phone, address);

        return `(
            $${position + 1},
            $${position + 2},
            $${position + 3},
            $${position + 4}
        )`;
    });

    try {
        const result = await dbPool.query(
            `INSERT INTO organizations
                (name, email, phone, address)
             VALUES ${placeholders.join(",")}
             RETURNING ${COLUMNS}`,
            values
        );

        return result.rows;
    } catch (error) {
        handleDatabaseError(error);
    }
}

export async function createOrganizationIfNotExistsService(data) {
    const {
        name,
        email,
        phone = null,
        address = null
    } = data;

    try {
        const result = await dbPool.query(
            `INSERT INTO organizations
                (name, email, phone, address)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (email) DO NOTHING
             RETURNING ${COLUMNS}`,
            [name, email, phone, address]
        );

        if (result.rowCount > 0) {
            return result.rows[0];
        }

        return await getOrganizationByEmailService(email);
    } catch (error) {
        handleDatabaseError(error);
    }
}

// ========================================
// READ OPERATIONS
// ========================================

export async function getAllOrganizationsService() {
    const result = await dbPool.query(
        `SELECT ${COLUMNS}
         FROM organizations
         ORDER BY id ASC`
    );

    return result.rows;
}

export async function getOrganizationByIdService(id) {
    const organizationId = parseId(id);

    const result = await dbPool.query(
        `SELECT ${COLUMNS}
         FROM organizations
         WHERE id = $1`,
        [organizationId]
    );

    if (result.rowCount === 0) {
        throwNotFound(organizationId);
    }

    return result.rows[0];
}

export async function getOrganizationByEmailService(email) {
    const result = await dbPool.query(
        `SELECT ${COLUMNS}
         FROM organizations
         WHERE email = $1`,
        [email]
    );

    if (result.rowCount === 0) {
        throw notFound();
    }

    return result.rows[0];
}

export async function getOrganizationByNameService(name) {
    const result = await dbPool.query(
        `SELECT ${COLUMNS}
         FROM organizations
         WHERE name = $1
         ORDER BY id ASC
         LIMIT 2`,
        [name]
    );

    if (result.rowCount === 0) {
        throw notFound();
    }

    if (result.rowCount > 1) {
        throw conflict(
            "Multiple organizations have this name. Use organization ID instead.",
            "AMBIGUOUS_ORGANIZATION_NAME"
        );
    }

    return result.rows[0];
}

export async function getOrganizationsByIdsService(ids) {
    const organizationIds = parseIds(ids);

    if (organizationIds.length === 0) {
        return [];
    }

    const result = await dbPool.query(
        `SELECT ${COLUMNS}
         FROM organizations
         WHERE id = ANY($1::bigint[])
         ORDER BY id ASC`,
        [organizationIds]
    );

    return result.rows;
}

export async function getOrganizationCountService() {
    const result = await dbPool.query(
        `SELECT COUNT(*) AS total
         FROM organizations`
    );

    return Number(result.rows[0].total);
}

// ========================================
// UPDATE OPERATIONS
// ========================================

export async function updateOrganizationService(id, data) {
    const organizationId = parseId(id);

    if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data)
    ) {
        throw badRequest(
            "Organization update data must be an object.",
            "INVALID_UPDATE_DATA"
        );
    }

    const fields = Object.keys(data).filter(
        field => ORGANIZATION_FIELDS.includes(field)
    );

    if (fields.length === 0) {
        throw badRequest(
            "No valid fields provided for update.",
            "NO_VALID_FIELDS"
        );
    }

    const values = fields.map(field => data[field]);

    const setClause = fields.map(
        (field, index) => `${field} = $${index + 1}`
    );

    setClause.push("updated_at = CURRENT_TIMESTAMP");

    values.push(organizationId);

    try {
        const result = await dbPool.query(
            `UPDATE organizations
             SET ${setClause.join(", ")}
             WHERE id = $${values.length}
             RETURNING ${COLUMNS}`,
            values
        );

        if (result.rowCount === 0) {
            throwNotFound(organizationId);
        }

        return result.rows[0];
    } catch (error) {
        handleDatabaseError(error);
    }
}

export async function updateOrganizationEmailService(id, email) {
    return updateOrganizationService(id, { email });
}

// ========================================
// DELETE OPERATIONS
// ========================================

// Permanent deletion.
// Do not expose this as a normal organization-management endpoint
// until procurement retention and authorization rules are defined.

export async function deleteOrganizationService(id) {
    const organizationId = parseId(id);

    const result = await dbPool.query(
        `DELETE FROM organizations
         WHERE id = $1
         RETURNING id, name`,
        [organizationId]
    );

    if (result.rowCount === 0) {
        throwNotFound(organizationId);
    }

    return result.rows[0];
}

export async function deleteOrganizationsBulkService(ids) {
    const organizationIds = parseIds(ids);

    if (organizationIds.length === 0) {
        return [];
    }

    const result = await dbPool.query(
        `DELETE FROM organizations
         WHERE id = ANY($1::bigint[])
         RETURNING id, name`,
        [organizationIds]
    );

    return result.rows;
}

// ========================================
// SEARCH OPERATIONS
// ========================================

export async function searchOrganizationsService(
    searchTerm,
    options = {}
) {
    const pattern = validateSearchTerm(searchTerm);

    return getFilteredOrganizations({
        conditions: [
            `(name ILIKE $1
              OR email ILIKE $1
              OR phone ILIKE $1
              OR address ILIKE $1)`
        ],
        values: [pattern],
        page: options.page ?? 1,
        limit: options.limit ?? DEFAULT_LIMIT,
        sortBy: options.sortBy ?? "name",
        order: options.order ?? "ASC"
    });
}

export async function filterOrganizationsService(
    filters,
    options = {}
) {
    const { conditions, values } = validateFilters(filters);

    if (conditions.length === 0) {
        throw badRequest(
            "At least one valid filter is required.",
            "NO_VALID_FILTERS"
        );
    }

    return getFilteredOrganizations({
        conditions,
        values,
        page: options.page ?? 1,
        limit: options.limit ?? DEFAULT_LIMIT,
        sortBy: options.sortBy ?? "name",
        order: options.order ?? "ASC"
    });
}

// ========================================
// PAGINATION
// ========================================

export async function getOrganizationsPaginatedService(options = {}) {
    return getFilteredOrganizations({
        conditions: [],
        values: [],
        page: options.page ?? 1,
        limit: options.limit ?? DEFAULT_LIMIT,
        sortBy: options.sortBy ?? "id",
        order: options.order ?? "ASC"
    });
}

// ========================================
// SORTING
// ========================================

export async function getOrganizationsSortedService(
    sortBy = "name",
    order = "ASC"
) {
    const sorting = validateSort(sortBy, order);

    const result = await dbPool.query(
        `SELECT ${COLUMNS}
         FROM organizations
         ORDER BY ${sorting.sortBy} ${sorting.sortOrder}, id ASC`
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
        sortBy = "name",
        order = "ASC",
        page = 1,
        limit = DEFAULT_LIMIT
    } = options;

    const conditions = [];
    const values = [];

    if (
        searchTerm !== undefined &&
        searchTerm !== null &&
        searchTerm !== ""
    ) {
        if (
            typeof searchTerm !== "string" ||
            !searchTerm.trim()
        ) {
            throw badRequest(
                "Search term must be a non-empty string.",
                "INVALID_SEARCH_TERM"
            );
        }

        const pattern = `%${escapeLikeValue(searchTerm.trim())}%`;

        values.push(pattern);
        const placeholder = `$${values.length}`;

        conditions.push(
            `(name ILIKE ${placeholder}
              OR email ILIKE ${placeholder}
              OR phone ILIKE ${placeholder}
              OR address ILIKE ${placeholder})`
        );
    }

    const filterResult = validateFilters(filters);

    for (let index = 0; index < filterResult.conditions.length; index++) {
        const field = Object.keys(filters).filter(
            key => filters[key] !== undefined &&
                filters[key] !== null &&
                filters[key] !== ""
        )[index];

        values.push(filterResult.values[index]);

        conditions.push(`${field} ILIKE $${values.length}`);
    }
    
    if (conditions.length === 0) {
        throw badRequest(
            "Provide a search term or at least one filter.",
            "SEARCH_CRITERIA_REQUIRED"
        );
    }

    return getFilteredOrganizations({
        conditions,
        values,
        page,
        limit,
        sortBy,
        order
    });
}

// ========================================
// EXISTENCE CHECKS
// ========================================

export async function organizationExistsService(id) {
    const organizationId = parseId(id);

    const result = await dbPool.query(
        `SELECT 1
         FROM organizations
         WHERE id = $1
         LIMIT 1`,
        [organizationId]
    );

    return result.rowCount > 0;
}

// Backward-compatible alias used by the validator.

export async function organizationExists(id) {
    return organizationExistsService(id);
}

export async function organizationEmailExistsService(email) {
    const result = await dbPool.query(
        `SELECT 1
         FROM organizations
         WHERE email = $1
         LIMIT 1`,
        [email]
    );

    return result.rowCount > 0;
}

export async function organizationNameExistsService(name) {
    const result = await dbPool.query(
        `SELECT 1
         FROM organizations
         WHERE name = $1
         LIMIT 1`,
        [name]
    );

    return result.rowCount > 0;
}

// ========================================
// STATISTICS
// ========================================

export async function getOrganizationStatisticsService() {
    const result = await dbPool.query(
        `SELECT
            COUNT(*) AS total_organizations,
            COUNT(phone) AS organizations_with_phone,
            COUNT(address) AS organizations_with_address,
            COUNT(*) FILTER (
                WHERE created_at >= CURRENT_DATE
            ) AS organizations_created_today
         FROM organizations`
    );

    const row = result.rows[0];

    return {
        totalOrganizations: Number(row.total_organizations),
        organizationsWithPhone: Number(row.organizations_with_phone),
        organizationsWithAddress: Number(row.organizations_with_address),
        organizationsCreatedToday: Number(
            row.organizations_created_today
        )
    };
}

// ========================================
// RECENT ORGANIZATIONS
// ========================================

export async function getRecentOrganizationsService(
    limit = DEFAULT_LIMIT
) {
    const page = validatePagination(1, limit);

    const result = await dbPool.query(
        `SELECT ${COLUMNS}
         FROM organizations
         ORDER BY created_at DESC, id DESC
         LIMIT $1`,
        [page.limit]
    );

    return result.rows;
}

// ========================================
// UNIQUE FIELD CHECKS
// ========================================

// Email uniqueness matches the current UNIQUE(email) constraint.
// Phone does not currently have a database UNIQUE constraint.

export async function isEmailTaken(email, excludeId = null) {
    const organizationId = excludeId === null
        ? null
        : parseId(excludeId);

    const result = await dbPool.query(
        `SELECT 1
         FROM organizations
         WHERE email = $1
           AND ($2::bigint IS NULL OR id <> $2::bigint)
         LIMIT 1`,
        [email, organizationId]
    );

    return result.rowCount > 0;
}

export async function isPhoneTaken(phone, excludeId = null) {
    const organizationId = excludeId === null
        ? null
        : parseId(excludeId);

    const result = await dbPool.query(
        `SELECT 1
         FROM organizations
         WHERE phone = $1
           AND ($2::bigint IS NULL OR id <> $2::bigint)
         LIMIT 1`,
        [phone, organizationId]
    );

    return result.rowCount > 0;
}
