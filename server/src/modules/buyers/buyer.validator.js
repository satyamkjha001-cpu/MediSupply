
import { buyerExists } from './buyer.service.js';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const NAME_MIN = 2;
const NAME_MAX = 150;

const EMAIL_MAX = 255;

const ADDRESS_MIN = 5;
const ADDRESS_MAX = 200;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+[1-9]\d{1,14}$/;
const ID_REGEX = /^[1-9]\d*$/;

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

const ALLOWED_SORT_ORDERS = ['ASC', 'DESC'];

// ---------------------------------------------------------------------------
// Helper Functions
// ---------------------------------------------------------------------------

const badRequest = (res, errorCode, message) => {
    return res.status(400).json({
        success: false,
        statusCode: 400,
        errorCode,
        message
    });
};

const isEmpty = (value) =>
    value === undefined ||
    value === null ||
    value === '';

const isValidBody = (body) =>
    body !== null &&
    typeof body === 'object' &&
    !Array.isArray(body);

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

// ---------------------------------------------------------------------------
// Validation Error Messages
// ---------------------------------------------------------------------------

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
// Validate Buyer ID
// ---------------------------------------------------------------------------

function validateBuyerId(req, res, next) {
    const { id } = req.params;

    // Keep BIGINT IDs as strings to avoid JavaScript precision loss.
    if (
        typeof id !== 'string' ||
        !ID_REGEX.test(id)
    ) {
        return badRequest(
            res,
            'INVALID_BUYER_ID',
            'Invalid buyer ID. It must be a positive integer.'
        );
    }

    next();
}

// ---------------------------------------------------------------------------
// Validate Create Buyer
// POST /buyers
// ---------------------------------------------------------------------------

function validateCreateBuyer(req, res, next) {
    const body = req.body;

    if (!isValidBody(body)) {
        return badRequest(
            res,
            'INVALID_REQUEST_BODY',
            'Request body must be a valid JSON object.'
        );
    }

    const { name, email, phone, address } = body;

    // Validate name
    if (!isValidName(name)) {
        return badRequest(res, ...ERRORS.name);
    }

    // Validate email
    if (!isValidEmail(email)) {
        return badRequest(res, ...ERRORS.email);
    }

    // Validate phone (optional)
    if (!isEmpty(phone) && !isValidPhone(phone)) {
        return badRequest(res, ...ERRORS.phone);
    }

    // Validate address (optional)
    if (!isEmpty(address) && !isValidAddress(address)) {
        return badRequest(res, ...ERRORS.address);
    }

    // Sanitize request body
    req.body = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: isEmpty(phone) ? null : phone.trim(),
        address: isEmpty(address) ? null : address.trim()
    };

    next();
}

// ---------------------------------------------------------------------------
// Validate Update Buyer
// PUT /buyers/:id
// PATCH /buyers/:id
// ---------------------------------------------------------------------------

function validateUpdateBuyer(req, res, next) {
    const body = req.body;

    if (!isValidBody(body)) {
        return badRequest(
            res,
            'INVALID_REQUEST_BODY',
            'Request body must be a valid JSON object.'
        );
    }

    const fields = Object.keys(body);

    // Reject unknown fields
    const invalidFields = fields.filter(
        (field) => !ALLOWED_UPDATE_FIELDS.includes(field)
    );

    if (invalidFields.length > 0) {
        return badRequest(
            res,
            'INVALID_UPDATE_FIELDS',
            `Invalid fields: ${invalidFields.join(', ')}.`
        );
    }

    // At least one field is required
    if (fields.length === 0) {
        return badRequest(
            res,
            'NO_FIELDS_TO_UPDATE',
            'At least one valid field must be provided for update.'
        );
    }

    const updates = {};

    // Validate name
    if (Object.hasOwn(body, 'name')) {
        if (!isValidName(body.name)) {
            return badRequest(res, ...ERRORS.name);
        }

        updates.name = body.name.trim();
    }

    // Validate email
    if (Object.hasOwn(body, 'email')) {
        if (!isValidEmail(body.email)) {
            return badRequest(res, ...ERRORS.email);
        }

        updates.email = body.email.trim().toLowerCase();
    }

    // Validate phone
    if (Object.hasOwn(body, 'phone')) {
        if (isEmpty(body.phone)) {
            updates.phone = null;
        } else if (isValidPhone(body.phone)) {
            updates.phone = body.phone.trim();
        } else {
            return badRequest(res, ...ERRORS.phone);
        }
    }

    // Validate address
    if (Object.hasOwn(body, 'address')) {
        if (isEmpty(body.address)) {
            updates.address = null;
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
// Check Buyer Existence
// Used before UPDATE / DELETE
// ---------------------------------------------------------------------------

async function validateBuyerExists(req, res, next) {
    try {
        const exists = await buyerExists(req.params.id);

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
// Validate Search Query
// GET /buyers/search?q=apollo
// ---------------------------------------------------------------------------

function validateSearchBuyerQuery(req, res, next) {
    const { q } = req.query;

    if (
        typeof q !== 'string' ||
        q.trim().length === 0
    ) {
        return badRequest(
            res,
            'MISSING_SEARCH_TERM',
            'Search term "q" is required and must be a non-empty string.'
        );
    }

    next();
}

// ---------------------------------------------------------------------------
// Validate Sorting Query
// GET /buyers?sortBy=name&order=ASC
// ---------------------------------------------------------------------------

function validateSortBuyerQuery(req, res, next) {
    const { sortBy, order } = req.query;

    if (
        sortBy !== undefined &&
        !ALLOWED_SORT_COLUMNS.includes(sortBy)
    ) {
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

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

export {
    validateBuyerId,
    validateCreateBuyer,
    validateUpdateBuyer,
    validateBuyerExists,
    validateSearchBuyerQuery,
    validateSortBuyerQuery
};
