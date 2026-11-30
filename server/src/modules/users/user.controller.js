
const PHONE_REGEX = /^\+?[1-9]\d{7,14}$/;

const sendValidationError = (res, message) => {
    return res.status(400).json({
        success: false,
        message
    });
};

const isValidId = (id) =>
    /^\d+$/.test(String(id)) &&
    Number.isSafeInteger(Number(id)) &&
    Number(id) > 0;

const isValidBoolean = (value) =>
    ['true', 'false'].includes(String(value));

export const validateUserId = (req, res, next) => {
    if (!isValidId(req.params.id)) {
        return sendValidationError(res, 'Invalid user ID');
    }

    next();
};

export const validatePaginationQuery = (req, res, next) => {
    const { page = '1', limit = '10' } = req.query;

    if (
        !/^\d+$/.test(String(page)) ||
        !/^\d+$/.test(String(limit))
    ) {
        return sendValidationError(
            res,
            'Page and limit must be positive integers'
        );
    }

    const parsedPage = Number(page);
    const parsedLimit = Number(limit);

    if (
        !Number.isSafeInteger(parsedPage) ||
        parsedPage < 1 ||
        !Number.isSafeInteger(parsedLimit) ||
        parsedLimit < 1 ||
        parsedLimit > 100
    ) {
        return sendValidationError(
            res,
            'Page must be at least 1 and limit must be between 1 and 100'
        );
    }

    next();
};

export const validateSearchUserQuery = (req, res, next) => {
    const { q } = req.query;

    if (
        typeof q !== 'string' ||
        q.trim().length < 1 ||
        q.trim().length > 150
    ) {
        return sendValidationError(
            res,
            'Search query must contain between 1 and 150 characters'
        );
    }

    next();
};

export const validateFilterUserQuery = (req, res, next) => {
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

    next();
};

export const validateSortUserQuery = (req, res, next) => {
    const { sortBy = 'created_at', order = 'DESC' } = req.query;

    const allowedSortFields = [
        'id',
        'first_name',
        'last_name',
        'email',
        'is_active',
        'created_at',
        'updated_at'
    ];

    if (!allowedSortFields.includes(sortBy)) {
        return sendValidationError(res, 'Invalid sortBy field');
    }

    if (!['ASC', 'DESC'].includes(String(order).toUpperCase())) {
        return sendValidationError(
            res,
            'Order must be ASC or DESC'
        );
    }

    next();
};

export const validateAdvancedSearchUserQuery = (
    req,
    res,
    next
) => {
    const { q, is_active } = req.query;

    if (
        q !== undefined &&
        (
            typeof q !== 'string' ||
            q.trim().length < 1 ||
            q.trim().length > 150
        )
    ) {
        return sendValidationError(res, 'Invalid search query');
    }

    if (
        is_active !== undefined &&
        !isValidBoolean(is_active)
    ) {
        return sendValidationError(
            res,
            'is_active must be true or false'
        );
    }

    next();
};

export const validateUpdateUser = (req, res, next) => {
    const allowedFields = ['first_name', 'last_name', 'phone'];
    const providedFields = Object.keys(req.body || {});

    if (providedFields.length === 0) {
        return sendValidationError(
            res,
            'Request body cannot be empty'
        );
    }

    const invalidFields = providedFields.filter(
        (field) => !allowedFields.includes(field)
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
            !PHONE_REGEX.test(phone)
        )
    ) {
        return sendValidationError(
            res,
            'Phone must be a valid international phone number'
        );
    }

    next();
};
