
const PHONE_REGEX = /^\+?[1-9]\d{7,14}$/;

const ID_REGEX = /^[1-9]\d*$/;
const MAX_ID = 9223372036854775807n;

const MAX_LIMIT = 100;
const MAX_SEARCH_LENGTH = 150;
const MAX_OFFSET = Number.MAX_SAFE_INTEGER;

const ALLOWED_SORT_FIELDS = [
    'id',
    'first_name',
    'last_name',
    'email',
    'is_active',
    'created_at',
    'updated_at'
];

const ALLOWED_UPDATE_FIELDS = [
    'first_name',
    'last_name',
    'phone'
];

const sendValidationError = (res, message) => {
    return res.status(400).json({
        success: false,
        message
    });
};

// ─────────────────────────────────────────────────────────────────────────────
// Shared helpers
// ─────────────────────────────────────────────────────────────────────────────

const isValidId = (id) => {
    if (typeof id !== 'string' || !ID_REGEX.test(id)) {
        return false;
    }

    try {
        return BigInt(id) <= MAX_ID;
    } catch {
        return false;
    }
};

const isValidBoolean = (value) =>
    value === 'true' || value === 'false';

const isPlainObject = (value) => {
    if (
        value === null ||
        typeof value !== 'object' ||
        Array.isArray(value)
    ) {
        return false;
    }

    const prototype = Object.getPrototypeOf(value);

    return (
        prototype === Object.prototype ||
        prototype === null
    );
};

const parsePositiveInteger = (value) => {
    if (
        typeof value !== 'string' ||
        !/^[1-9]\d*$/.test(value)
    ) {
        return null;
    }

    const parsed = Number(value);

    if (!Number.isSafeInteger(parsed)) {
        return null;
    }

    return parsed;
};

const setValidatedQuery = (req, values) => {
    req.validatedQuery = {
        ...(req.validatedQuery || {}),
        ...values
    };
};

const rejectUnknownQueryFields = (req, res, allowedFields) => {
    const unknownFields = Object.keys(req.query).filter(
        field => !allowedFields.includes(field)
    );

    if (unknownFields.length > 0) {
        return sendValidationError(
            res,
            `Unknown query parameter(s): ${unknownFields.join(', ')}`
        );
    }

    return null;
};

// ─────────────────────────────────────────────────────────────────────────────
// User ID validation
// ─────────────────────────────────────────────────────────────────────────────

export const validateUserId = (req, res, next) => {
    if (!isValidId(req.params.id)) {
        return sendValidationError(res, 'Invalid user ID');
    }

    // PostgreSQL BIGINT IDs remain strings.
    next();
};

// ─────────────────────────────────────────────────────────────────────────────
// Pagination validation
// ─────────────────────────────────────────────────────────────────────────────

export const validatePaginationQuery = (req, res, next) => {
    const unknownError = rejectUnknownQueryFields(
        req,
        res,
        ['page', 'limit']
    );

    if (unknownError) return unknownError;

    const { page = '1', limit = '10' } = req.query;

    const parsedPage = parsePositiveInteger(page);
    const parsedLimit = parsePositiveInteger(limit);

    if (
        parsedPage === null ||
        parsedLimit === null ||
        parsedLimit > MAX_LIMIT
    ) {
        return sendValidationError(
            res,
            'Page must be a positive safe integer and limit must be between 1 and 100'
        );
    }

    const offset = (parsedPage - 1) * parsedLimit;

    if (
        !Number.isSafeInteger(offset) ||
        offset < 0 ||
        offset > MAX_OFFSET
    ) {
        return sendValidationError(
            res,
            'Pagination offset exceeds the supported range'
        );
    }

    setValidatedQuery(req, {
        page: parsedPage,
        limit: parsedLimit
    });

    next();
};

// ─────────────────────────────────────────────────────────────────────────────
// Search validation
// ─────────────────────────────────────────────────────────────────────────────

export const validateSearchUserQuery = (req, res, next) => {
    const unknownError = rejectUnknownQueryFields(
        req,
        res,
        ['q']
    );

    if (unknownError) return unknownError;

    const { q } = req.query;

    if (typeof q !== 'string') {
        return sendValidationError(
            res,
            'Search query must be a string'
        );
    }

    const searchTerm = q.trim();

    if (
        searchTerm.length < 1 ||
        searchTerm.length > MAX_SEARCH_LENGTH
    ) {
        return sendValidationError(
            res,
            'Search query must contain between 1 and 150 characters'
        );
    }

    setValidatedQuery(req, {
        q: searchTerm
    });

    next();
};

// ─────────────────────────────────────────────────────────────────────────────
// Filter validation
// ─────────────────────────────────────────────────────────────────────────────

export const validateFilterUserQuery = (req, res, next) => {
    const unknownError = rejectUnknownQueryFields(
        req,
        res,
        ['is_active']
    );

    if (unknownError) return unknownError;

    const { is_active } = req.query;

    if (
        is_active !== undefined &&
        !isValidBoolean(is_active)
    ) {
        return sendValidationError(
            res,
            'is_active must be true or false'
        );
    }

    const validatedValues = {};

    if (is_active !== undefined) {
        validatedValues.is_active = is_active === 'true';
    }

    setValidatedQuery(req, validatedValues);

    next();
};

// ─────────────────────────────────────────────────────────────────────────────
// Sorting validation
// ─────────────────────────────────────────────────────────────────────────────

export const validateSortUserQuery = (req, res, next) => {
    const unknownError = rejectUnknownQueryFields(
        req,
        res,
        ['sortBy', 'order']
    );

    if (unknownError) return unknownError;

    const {
        sortBy = 'created_at',
        order = 'DESC'
    } = req.query;

    if (
        typeof sortBy !== 'string' ||
        !ALLOWED_SORT_FIELDS.includes(sortBy)
    ) {
        return sendValidationError(
            res,
            'Invalid sortBy field'
        );
    }

    if (typeof order !== 'string') {
        return sendValidationError(
            res,
            'Order must be ASC or DESC'
        );
    }

    const normalizedOrder = order.toUpperCase();

    if (!['ASC', 'DESC'].includes(normalizedOrder)) {
        return sendValidationError(
            res,
            'Order must be ASC or DESC'
        );
    }

    setValidatedQuery(req, {
        sortBy,
        order: normalizedOrder
    });

    next();
};

// ─────────────────────────────────────────────────────────────────────────────
// Advanced search validation
// ─────────────────────────────────────────────────────────────────────────────

export const validateAdvancedSearchUserQuery = (
    req,
    res,
    next
) => {
    const unknownError = rejectUnknownQueryFields(
        req,
        res,
        ['q', 'is_active']
    );

    if (unknownError) return unknownError;

    const { q, is_active } = req.query;

    if (q === undefined && is_active === undefined) {
        return sendValidationError(
            res,
            'At least one search criterion or filter is required'
        );
    }

    const validatedValues = {};

    if (q !== undefined) {
        if (typeof q !== 'string') {
            return sendValidationError(
                res,
                'Search query must be a string'
            );
        }

        const searchTerm = q.trim();

        if (
            searchTerm.length < 1 ||
            searchTerm.length > MAX_SEARCH_LENGTH
        ) {
            return sendValidationError(
                res,
                'Search query must contain between 1 and 150 characters'
            );
        }

        validatedValues.q = searchTerm;
    }

    if (is_active !== undefined) {
        if (!isValidBoolean(is_active)) {
            return sendValidationError(
                res,
                'is_active must be true or false'
            );
        }

        validatedValues.is_active = is_active === 'true';
    }

    setValidatedQuery(req, validatedValues);

    next();
};

// ─────────────────────────────────────────────────────────────────────────────
// Update user validation
// ─────────────────────────────────────────────────────────────────────────────

export const validateUpdateUser = (req, res, next) => {
    if (!isPlainObject(req.body)) {
        return sendValidationError(
            res,
            'Request body must be a valid JSON object'
        );
    }

    const providedFields = Object.keys(req.body);

    if (providedFields.length === 0) {
        return sendValidationError(
            res,
            'Request body cannot be empty'
        );
    }

    const invalidFields = providedFields.filter(
        field => !ALLOWED_UPDATE_FIELDS.includes(field)
    );

    if (invalidFields.length > 0) {
        return sendValidationError(
            res,
            `Fields cannot be updated through this endpoint: ${invalidFields.join(', ')}`
        );
    }

    const { first_name, last_name, phone } = req.body;

    if (
        first_name !== undefined &&
        (
            typeof first_name !== 'string' ||
            first_name.trim().length < 1 ||
            first_name.trim().length > 100
        )
    ) {
        return sendValidationError(
            res,
            'First name must contain between 1 and 100 characters'
        );
    }

    if (
        last_name !== undefined &&
        (
            typeof last_name !== 'string' ||
            last_name.trim().length < 1 ||
            last_name.trim().length > 100
        )
    ) {
        return sendValidationError(
            res,
            'Last name must contain between 1 and 100 characters'
        );
    }

    if (
        phone !== undefined &&
        phone !== null &&
        (
            typeof phone !== 'string' ||
            !PHONE_REGEX.test(phone) ||
            phone.length > 20
        )
    ) {
        return sendValidationError(
            res,
            'Phone must be a valid international phone number'
        );
    }

    if (first_name !== undefined) {
        req.body.first_name = first_name.trim();
    }

    if (last_name !== undefined) {
        req.body.last_name = last_name.trim();
    }

    next();
};

export const validatePlatformRoleAssignment = (req, res, next) => {
    if (!isPlainObject(req.body)) {
        return sendValidationError(res, 'Request body must be a valid JSON object');
    }

    const fields = Object.keys(req.body);
    if (
        fields.length !== 1 ||
        fields[0] !== 'platform_role' ||
        !['buyer', 'supplier', 'admin'].includes(req.body.platform_role)
    ) {
        return sendValidationError(
            res,
            'platform_role must be one of: buyer, supplier, admin'
        );
    }

    next();
};

// ─────────────────────────────────────────────────────────────────────────────
// Combined Users list query validation
// ─────────────────────────────────────────────────────────────────────────────

export const validateGetUsersQuery = (req, res, next) => {
    const unknownError = rejectUnknownQueryFields(
        req,
        res,
        ['page', 'limit', 'q', 'is_active', 'sortBy', 'order']
    );

    if (unknownError) return unknownError;

    const {
        page = '1',
        limit = '10',
        q,
        is_active,
        sortBy = 'created_at',
        order = 'DESC'
    } = req.query;

    const parsedPage = parsePositiveInteger(page);
    const parsedLimit = parsePositiveInteger(limit);

    if (
        parsedPage === null ||
        parsedLimit === null ||
        parsedLimit > MAX_LIMIT
    ) {
        return sendValidationError(
            res,
            'Page must be a positive safe integer and limit must be between 1 and 100'
        );
    }

    const offset = (parsedPage - 1) * parsedLimit;

    if (!Number.isSafeInteger(offset) || offset < 0) {
        return sendValidationError(
            res,
            'Pagination offset exceeds the supported range'
        );
    }

    const validatedValues = {
        page: parsedPage,
        limit: parsedLimit
    };

    if (q !== undefined) {
        if (typeof q !== 'string') {
            return sendValidationError(
                res,
                'Search query must be a string'
            );
        }

        const searchTerm = q.trim();

        if (
            searchTerm.length < 1 ||
            searchTerm.length > MAX_SEARCH_LENGTH
        ) {
            return sendValidationError(
                res,
                'Search query must contain between 1 and 150 characters'
            );
        }

        validatedValues.q = searchTerm;
    }

    if (is_active !== undefined) {
        if (!isValidBoolean(is_active)) {
            return sendValidationError(
                res,
                'is_active must be true or false'
            );
        }

        validatedValues.is_active = is_active === 'true';
    }

    if (
        typeof sortBy !== 'string' ||
        !ALLOWED_SORT_FIELDS.includes(sortBy)
    ) {
        return sendValidationError(
            res,
            'Invalid sortBy field'
        );
    }

    if (typeof order !== 'string') {
        return sendValidationError(
            res,
            'Order must be ASC or DESC'
        );
    }

    const normalizedOrder = order.toUpperCase();

    if (!['ASC', 'DESC'].includes(normalizedOrder)) {
        return sendValidationError(
            res,
            'Order must be ASC or DESC'
        );
    }

    validatedValues.sortBy = sortBy;
    validatedValues.order = normalizedOrder;

    setValidatedQuery(req, validatedValues);

    next();
};

// ─────────────────────────────────────────────────────────────────────────────
// Users count query validation
// ─────────────────────────────────────────────────────────────────────────────

export const validateCountUsersQuery = (req, res, next) => {
    const unknownError = rejectUnknownQueryFields(
        req,
        res,
        ['is_active']
    );

    if (unknownError) return unknownError;

    const { is_active } = req.query;
    const validatedValues = {};

    if (is_active !== undefined) {
        if (!isValidBoolean(is_active)) {
            return sendValidationError(
                res,
                'is_active must be true or false'
            );
        }

        validatedValues.is_active = is_active === 'true';
    }

    setValidatedQuery(req, validatedValues);

    next();
};
