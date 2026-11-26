import { buyerExists } from './buyer.service.js';

// ---------------------------------------------------------------------------
// Constants (aligned with organizations table & organization.validator.js)
// ---------------------------------------------------------------------------

const NAME_MIN = 2;
const NAME_MAX = 150;
const EMAIL_MAX = 255;
const ADDRESS_MIN = 5;
const ADDRESS_MAX = 200;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+[1-9]\d{1,14}$/;
const ID_REGEX = /^[1-9]\d*$/;
const MAX_ID = Number.MAX_SAFE_INTEGER; // covers Postgres BIGINT id range

const ALLOWED_UPDATE_FIELDS = ['name', 'email', 'phone', 'address'];
const ALLOWED_SORT_COLUMNS = ['id', 'name', 'email', 'created_at', 'updated_at'];
const ALLOWED_SORT_ORDERS = ['ASC', 'DESC'];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const badRequest = (res, errorCode, message) =>
    res.status(400).json({
        success: false,
        statusCode: 400,
        errorCode,
        message
    });

const isEmpty = (value) =>
    value === undefined || value === null || value === '';

const isValidName = (value) =>
    typeof value === 'string' &&
    value.trim().length >= NAME_MIN &&
    value.trim().length <= NAME_MAX;

const isValidEmail = (value) =>
    typeof value === 'string' &&
    value.trim().length <= EMAIL_MAX &&
    EMAIL_REGEX.test(value.trim());

const isValidPhone = (value) =>
    typeof value === 'string' &&
    PHONE_REGEX.test(value.trim());

const isValidAddress = (value) =>
    typeof value === 'string' &&
    value.trim().length >= ADDRESS_MIN &&
    value.trim().length <= ADDRESS_MAX;

const ERRORS = {
    name: [
        'INVALID_BUYER_NAME',
        `Buyer name must be between ${NAME_MIN} and ${NAME_MAX} characters.`
    ],
    email: [
        'INVALID_BUYER_EMAIL',
        'Invalid buyer email address.'
    ],
    phone: [
        'INVALID_BUYER_PHONE',
        'Phone number must use international E.164 format, e.g. +919876543210.'
    ],
    address: [
        'INVALID_BUYER_ADDRESS',
        `Address must be between ${ADDRESS_MIN} and ${ADDRESS_MAX} characters.`
    ]
};

// ---------------------------------------------------------------------------
// Middleware: Validate :id param
// ---------------------------------------------------------------------------

function validateBuyerId(req, res, next) {
    const { id } = req.params;
    const numericId = Number(id);

    if (!ID_REGEX.test(id) || !Number.isSafeInteger(numericId) || numericId > MAX_ID) {
        return badRequest(
            res,
            'INVALID_BUYER_ID',
            'Invalid buyer ID. It must be a positive integer.'
        );
    }

    next();
}

// ---------------------------------------------------------------------------
// Middleware: Validate POST /buyers body
// ---------------------------------------------------------------------------

function validateCreateBuyer(req, res, next) {
    const { name, email, phone, address } = req.body ?? {};

    if (!isValidName(name)) {
        return badRequest(res, ...ERRORS.name);
    }

    if (!isValidEmail(email)) {
        return badRequest(res, ...ERRORS.email);
    }

    if (!isEmpty(phone) && !isValidPhone(phone)) {
        return badRequest(res, ...ERRORS.phone);
    }

    if (!isEmpty(address) && !isValidAddress(address)) {
        return badRequest(res, ...ERRORS.address);
    }

    // Store sanitized values so the controller only receives clean input
    req.body = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: isEmpty(phone) ? null : phone.trim(),
        address: isEmpty(address) ? null : address.trim()
    };

    next();
}

// ---------------------------------------------------------------------------
// Middleware: Validate PUT/PATCH /buyers/:id body
// ---------------------------------------------------------------------------

function validateUpdateBuyer(req, res, next) {
    const body = req.body ?? {};

    const hasFields = ALLOWED_UPDATE_FIELDS.some((field) =>
        Object.hasOwn(body, field)
    );

    if (!hasFields) {
        return badRequest(
            res,
            'NO_FIELDS_TO_UPDATE',
            'At least one valid field must be provided for update.'
        );
    }

    const updates = {};

    if (Object.hasOwn(body, 'name')) {
        if (!isValidName(body.name)) {
            return badRequest(res, ...ERRORS.name);
        }
        updates.name = body.name.trim();
    }

    if (Object.hasOwn(body, 'email')) {
        if (!isValidEmail(body.email)) {
            return badRequest(res, ...ERRORS.email);
        }
        updates.email = body.email.trim().toLowerCase();
    }

    if (Object.hasOwn(body, 'phone')) {
        if (isEmpty(body.phone)) {
            updates.phone = null; // clears phone number
        } else if (isValidPhone(body.phone)) {
            updates.phone = body.phone.trim();
        } else {
            return badRequest(res, ...ERRORS.phone);
        }
    }

    if (Object.hasOwn(body, 'address')) {
        if (isEmpty(body.address)) {
            updates.address = null; // clears address
        } else if (isValidAddress(body.address)) {
            updates.address = body.address.trim();
        } else {
            return badRequest(res, ...ERRORS.address);
        }
    }

    req.body = updates;
    next();
}

// ---------------------------------------------------------------------------
// Middleware: Check that buyer exists before UPDATE / DELETE
// ---------------------------------------------------------------------------

async function validateBuyerExists(req, res, next) {
    try {
        const exists = await buyerExists(Number(req.params.id));

        if (!exists) {
            return res.status(404).json({
                success: false,
                statusCode: 404,
                errorCode: 'BUYER_NOT_FOUND',
                message: 'Buyer organization does not exist.'
            });
        }

        next();
    } catch (error) {
        next(error);
    }
}

// ---------------------------------------------------------------------------
// Middleware: Validate query params for search & sort
// ---------------------------------------------------------------------------

function validateSearchBuyerQuery(req, res, next) {
    const { q } = req.query;

    if (typeof q !== 'string' || q.trim() === '') {
        return badRequest(
            res,
            'MISSING_SEARCH_TERM',
            'Search term "q" is required and must be a non-empty string.'
        );
    }

    next();
}

function validateSortBuyerQuery(req, res, next) {
    const { sortBy, order } = req.query;

    if (sortBy !== undefined && !ALLOWED_SORT_COLUMNS.includes(sortBy)) {
        return badRequest(
            res,
            'INVALID_SORT_FIELD',
            `Invalid sort field. Allowed: ${ALLOWED_SORT_COLUMNS.join(', ')}.`
        );
    }

    if (
        order !== undefined &&
        !ALLOWED_SORT_ORDERS.includes(String(order).toUpperCase())
    ) {
        return badRequest(
            res,
            'INVALID_SORT_ORDER',
            'Sort order must be ASC or DESC.'
        );
    }

    next();
}

export {
    validateBuyerId,
    validateCreateBuyer,
    validateUpdateBuyer,
    validateBuyerExists,
    validateSearchBuyerQuery,
    validateSortBuyerQuery
};
