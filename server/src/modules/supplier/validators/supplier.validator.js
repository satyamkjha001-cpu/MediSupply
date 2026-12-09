
import { supplierExists } from '../services/supplier.service.js';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const NAME_MIN = 2;
const NAME_MAX = 150;
const EMAIL_MAX = 255;
const ADDRESS_MIN = 5;
const ADDRESS_MAX = 200;
const SKU_MAX = 100;
const SEARCH_MAX = 150;

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 100;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+[1-9]\d{1,14}$/;
const CURRENCY_REGEX = /^[A-Z]{3}$/;
const ID_REGEX = /^[1-9]\d*$/;

const ALLOWED_UPDATE_FIELDS = [
    'name',
    'email',
    'phone',
    'address'
];

const ALLOWED_VERIFICATION_STATUSES = [
    'pending',
    'approved',
    'rejected',
    'suspended'
];

const ALLOWED_SORT_COLUMNS = [
    'id',
    'name',
    'email',
    'status',
    'created_at',
    'updated_at'
];

const ALLOWED_SORT_ORDERS = ['ASC', 'DESC'];

const ALLOWED_SUPPLIER_PRODUCT_UPDATE_FIELDS = [
    'supplier_sku',
    'price',
    'currency',
    'minimum_order_quantity',
    'available_quantity',
    'is_available'
];

// ---------------------------------------------------------------------------
// Response Helper
// ---------------------------------------------------------------------------

const badRequest = (res, errorCode, message) =>
    res.status(400).json({
        success: false,
        statusCode: 400,
        errorCode,
        message
    });

// ---------------------------------------------------------------------------
// General Validation Helpers
// ---------------------------------------------------------------------------

const isEmpty = (value) =>
    value === undefined || value === null || value === '';

const isPositiveInt = (value) => {
    if (
        typeof value !== 'string' &&
        typeof value !== 'number'
    ) {
        return false;
    }

    const str = String(value);
    const num = Number(value);

    return (
        ID_REGEX.test(str) &&
        Number.isSafeInteger(num)
    );
};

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

const isNonNegativeNumber = (value) =>
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0;

const isPositiveNumber = (value) =>
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value > 0;

const isValidSearchTerm = (value) =>
    typeof value === 'string' &&
    value.trim().length > 0 &&
    value.trim().length <= SEARCH_MAX;

const isValidStatus = (value) =>
    typeof value === 'string' &&
    ALLOWED_VERIFICATION_STATUSES.includes(
        value.trim().toLowerCase()
    );

// ---------------------------------------------------------------------------
// Param Validators
// ---------------------------------------------------------------------------

function validateSupplierId(req, res, next) {
    if (!isPositiveInt(req.params.id)) {
        return badRequest(
            res,
            'INVALID_SUPPLIER_ID',
            'Supplier ID must be a positive safe integer.'
        );
    }

    next();
}

function validateProductIdParam(req, res, next) {
    if (!isPositiveInt(req.params.productId)) {
        return badRequest(
            res,
            'INVALID_PRODUCT_ID',
            'Product ID must be a positive safe integer.'
        );
    }

    next();
}

// ---------------------------------------------------------------------------
// Supplier Body Validators
// ---------------------------------------------------------------------------

function validateCreateSupplier(req, res, next) {
    const body = req.body ?? {};

    // Mode 1: Register an existing organization as a supplier.
    if (
        Object.hasOwn(body, 'organization_id') &&
        body.organization_id !== undefined
    ) {
        if (!isPositiveInt(body.organization_id)) {
            return badRequest(
                res,
                'INVALID_ORGANIZATION_ID',
                'organization_id must be a positive integer.'
            );
        }

        req.body = {
            organization_id: Number(body.organization_id)
        };

        return next();
    }

    // Mode 2: Create a new organization and register it as a supplier.
    const {
        name,
        email,
        phone,
        address
    } = body;

    if (!isValidName(name)) {
        return badRequest(
            res,
            'INVALID_SUPPLIER_NAME',
            `Supplier name must be between ${NAME_MIN} and ${NAME_MAX} characters.`
        );
    }

    if (!isValidEmail(email)) {
        return badRequest(
            res,
            'INVALID_SUPPLIER_EMAIL',
            'Invalid supplier email address.'
        );
    }

    if (!isEmpty(phone) && !isValidPhone(phone)) {
        return badRequest(
            res,
            'INVALID_SUPPLIER_PHONE',
            'Phone number must use international E.164 format, e.g. +919876543210.'
        );
    }

    if (!isEmpty(address) && !isValidAddress(address)) {
        return badRequest(
            res,
            'INVALID_SUPPLIER_ADDRESS',
            `Address must be between ${ADDRESS_MIN} and ${ADDRESS_MAX} characters.`
        );
    }

    req.body = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: isEmpty(phone) ? null : phone.trim(),
        address: isEmpty(address) ? null : address.trim()
    };

    next();
}

function validateUpdateSupplier(req, res, next) {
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
            return badRequest(
                res,
                'INVALID_SUPPLIER_NAME',
                `Supplier name must be between ${NAME_MIN} and ${NAME_MAX} characters.`
            );
        }

        updates.name = body.name.trim();
    }

    if (Object.hasOwn(body, 'email')) {
        if (!isValidEmail(body.email)) {
            return badRequest(
                res,
                'INVALID_SUPPLIER_EMAIL',
                'Invalid supplier email address.'
            );
        }

        updates.email = body.email.trim().toLowerCase();
    }

    if (Object.hasOwn(body, 'phone')) {
        if (isEmpty(body.phone)) {
            updates.phone = null;
        } else if (isValidPhone(body.phone)) {
            updates.phone = body.phone.trim();
        } else {
            return badRequest(
                res,
                'INVALID_SUPPLIER_PHONE',
                'Phone number must use international E.164 format.'
            );
        }
    }

    if (Object.hasOwn(body, 'address')) {
        if (isEmpty(body.address)) {
            updates.address = null;
        } else if (isValidAddress(body.address)) {
            updates.address = body.address.trim();
        } else {
            return badRequest(
                res,
                'INVALID_SUPPLIER_ADDRESS',
                `Address must be between ${ADDRESS_MIN} and ${ADDRESS_MAX} characters.`
            );
        }
    }

    req.body = updates;

    next();
}

// ---------------------------------------------------------------------------
// Supplier Existence Validator
// ---------------------------------------------------------------------------

async function validateSupplierExists(req, res, next) {
    try {
        const exists = await supplierExists(
            Number(req.params.id)
        );

        if (!exists) {
            return res.status(404).json({
                success: false,
                statusCode: 404,
                errorCode: 'SUPPLIER_NOT_FOUND',
                message: `Supplier with ID ${req.params.id} not found.`
            });
        }

        next();
    } catch (error) {
        next(error);
    }
}

// ---------------------------------------------------------------------------
// Pagination Validator
// ---------------------------------------------------------------------------

function validatePaginationQuery(req, res, next) {
    const { page, limit } = req.query;

    if (page !== undefined) {
        if (
            !isPositiveInt(page) ||
            Number(page) > Number.MAX_SAFE_INTEGER
        ) {
            return badRequest(
                res,
                'INVALID_PAGE',
                'page must be a positive integer.'
            );
        }
    }

    if (limit !== undefined) {
        if (
            !isPositiveInt(limit) ||
            Number(limit) > MAX_LIMIT
        ) {
            return badRequest(
                res,
                'INVALID_LIMIT',
                `limit must be a positive integer between 1 and ${MAX_LIMIT}.`
            );
        }
    }

    next();
}

// ---------------------------------------------------------------------------
// Search Validator
// ---------------------------------------------------------------------------

function validateSearchSupplierQuery(req, res, next) {
    const { q } = req.query;

    if (!isValidSearchTerm(q)) {
        return badRequest(
            res,
            'INVALID_SEARCH_TERM',
            `Search term q is required and must contain between 1 and ${SEARCH_MAX} characters.`
        );
    }

    next();
}

// ---------------------------------------------------------------------------
// Filter Validator
// ---------------------------------------------------------------------------

function validateFilterSupplierQuery(req, res, next) {
    const { name, email, status } = req.query;

    const filters = [name, email, status];

    const hasAnyFilter = filters.some(
        (value) =>
            typeof value === 'string' &&
            value.trim() !== ''
    );

    if (!hasAnyFilter) {
        return badRequest(
            res,
            'NO_VALID_FILTERS',
            'Provide at least one filter: name, email, or status.'
        );
    }

    if (
        name !== undefined &&
        (typeof name !== 'string' || name.trim().length > NAME_MAX)
    ) {
        return badRequest(
            res,
            'INVALID_FILTER_NAME',
            `name must be a string up to ${NAME_MAX} characters.`
        );
    }

    if (
        email !== undefined &&
        (typeof email !== 'string' || email.trim().length > EMAIL_MAX)
    ) {
        return badRequest(
            res,
            'INVALID_FILTER_EMAIL',
            `email must be a string up to ${EMAIL_MAX} characters.`
        );
    }

    if (
        status !== undefined &&
        status !== '' &&
        !isValidStatus(status)
    ) {
        return badRequest(
            res,
            'INVALID_VERIFICATION_STATUS',
            `Status must be one of: ${ALLOWED_VERIFICATION_STATUSES.join(', ')}.`
        );
    }

    next();
}

// ---------------------------------------------------------------------------
// Sort Validator
// ---------------------------------------------------------------------------

function validateSortSupplierQuery(req, res, next) {
    const { sortBy, order } = req.query;

    if (
        sortBy !== undefined &&
        (
            typeof sortBy !== 'string' ||
            !ALLOWED_SORT_COLUMNS.includes(sortBy)
        )
    ) {
        return badRequest(
            res,
            'INVALID_SORT_FIELD',
            `Invalid sort field. Allowed: ${ALLOWED_SORT_COLUMNS.join(', ')}.`
        );
    }

    if (
        order !== undefined &&
        (
            typeof order !== 'string' ||
            !ALLOWED_SORT_ORDERS.includes(order.toUpperCase())
        )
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
// Advanced Search Validator
// ---------------------------------------------------------------------------

function validateAdvancedSearchSupplierQuery(req, res, next) {
    const {
        q,
        status
    } = req.query;

    if (
        q !== undefined &&
        !isValidSearchTerm(q)
    ) {
        return badRequest(
            res,
            'INVALID_SEARCH_TERM',
            `Search term must contain between 1 and ${SEARCH_MAX} characters.`
        );
    }

    if (
        status !== undefined &&
        !isValidStatus(status)
    ) {
        return badRequest(
            res,
            'INVALID_VERIFICATION_STATUS',
            `Status must be one of: ${ALLOWED_VERIFICATION_STATUSES.join(', ')}.`
        );
    }

    next();
}

// ---------------------------------------------------------------------------
// Supplier Product Validators
// ---------------------------------------------------------------------------

function validateAddSupplierProduct(req, res, next) {
    const {
        product_id,
        supplier_sku,
        price,
        currency,
        minimum_order_quantity,
        available_quantity,
        is_available
    } = req.body ?? {};

    if (!isPositiveInt(product_id)) {
        return badRequest(
            res,
            'INVALID_PRODUCT_ID',
            'product_id is required and must be a positive integer.'
        );
    }

    if (
        !isEmpty(supplier_sku) &&
        (
            typeof supplier_sku !== 'string' ||
            supplier_sku.trim().length > SKU_MAX
        )
    ) {
        return badRequest(
            res,
            'INVALID_SUPPLIER_SKU',
            `supplier_sku must be a string up to ${SKU_MAX} characters.`
        );
    }

    if (
        !isEmpty(price) &&
        !isNonNegativeNumber(price)
    ) {
        return badRequest(
            res,
            'INVALID_PRICE',
            'price must be a non-negative number.'
        );
    }

    if (
        !isEmpty(currency) &&
        (
            typeof currency !== 'string' ||
            !CURRENCY_REGEX.test(currency.trim().toUpperCase())
        )
    ) {
        return badRequest(
            res,
            'INVALID_CURRENCY',
            'currency must be a 3-letter currency code, e.g. INR or USD.'
        );
    }

    if (
        !isEmpty(minimum_order_quantity) &&
        !isPositiveNumber(minimum_order_quantity)
    ) {
        return badRequest(
            res,
            'INVALID_MINIMUM_ORDER_QUANTITY',
            'minimum_order_quantity must be greater than 0.'
        );
    }

    if (
        !isEmpty(available_quantity) &&
        !isNonNegativeNumber(available_quantity)
    ) {
        return badRequest(
            res,
            'INVALID_AVAILABLE_QUANTITY',
            'available_quantity must be a non-negative number.'
        );
    }

    if (
        is_available !== undefined &&
        typeof is_available !== 'boolean'
    ) {
        return badRequest(
            res,
            'INVALID_IS_AVAILABLE',
            'is_available must be a boolean.'
        );
    }

    req.body = {
        product_id: Number(product_id),
        supplier_sku: isEmpty(supplier_sku)
            ? null
            : supplier_sku.trim(),
        price: isEmpty(price) ? null : price,
        currency: isEmpty(currency)
            ? 'INR'
            : currency.trim().toUpperCase(),
        minimum_order_quantity: isEmpty(minimum_order_quantity)
            ? null
            : minimum_order_quantity,
        available_quantity: isEmpty(available_quantity)
            ? null
            : available_quantity,
        is_available: is_available === undefined
            ? true
            : is_available
    };

    next();
}

// ---------------------------------------------------------------------------
// Update Supplier Product Validator
// ---------------------------------------------------------------------------

function validateUpdateSupplierProduct(req, res, next) {
    const body = req.body ?? {};

    const hasFields = ALLOWED_SUPPLIER_PRODUCT_UPDATE_FIELDS.some(
        (field) => Object.hasOwn(body, field)
    );

    if (!hasFields) {
        return badRequest(
            res,
            'NO_FIELDS_TO_UPDATE',
            'At least one valid listing field must be provided for update.'
        );
    }

    const updates = {};

    if (Object.hasOwn(body, 'supplier_sku')) {
        if (isEmpty(body.supplier_sku)) {
            updates.supplier_sku = null;
        } else if (
            typeof body.supplier_sku === 'string' &&
            body.supplier_sku.trim().length <= SKU_MAX
        ) {
            updates.supplier_sku = body.supplier_sku.trim();
        } else {
            return badRequest(
                res,
                'INVALID_SUPPLIER_SKU',
                `supplier_sku must be a string up to ${SKU_MAX} characters.`
            );
        }
    }

    if (Object.hasOwn(body, 'price')) {
        if (body.price === null) {
            updates.price = null;
        } else if (isNonNegativeNumber(body.price)) {
            updates.price = body.price;
        } else {
            return badRequest(
                res,
                'INVALID_PRICE',
                'price must be a non-negative number or null.'
            );
        }
    }

    if (Object.hasOwn(body, 'currency')) {
        if (
            typeof body.currency === 'string' &&
            CURRENCY_REGEX.test(body.currency.trim().toUpperCase())
        ) {
            updates.currency = body.currency.trim().toUpperCase();
        } else {
            return badRequest(
                res,
                'INVALID_CURRENCY',
                'currency must be a 3-letter currency code.'
            );
        }
    }

    if (Object.hasOwn(body, 'minimum_order_quantity')) {
        if (body.minimum_order_quantity === null) {
            updates.minimum_order_quantity = null;
        } else if (isPositiveNumber(body.minimum_order_quantity)) {
            updates.minimum_order_quantity = body.minimum_order_quantity;
        } else {
            return badRequest(
                res,
                'INVALID_MINIMUM_ORDER_QUANTITY',
                'minimum_order_quantity must be greater than 0 or null.'
            );
        }
    }

    if (Object.hasOwn(body, 'available_quantity')) {
        if (body.available_quantity === null) {
            updates.available_quantity = null;
        } else if (isNonNegativeNumber(body.available_quantity)) {
            updates.available_quantity = body.available_quantity;
        } else {
            return badRequest(
                res,
                'INVALID_AVAILABLE_QUANTITY',
                'available_quantity must be a non-negative number or null.'
            );
        }
    }

    if (Object.hasOwn(body, 'is_available')) {
        if (typeof body.is_available !== 'boolean') {
            return badRequest(
                res,
                'INVALID_IS_AVAILABLE',
                'is_available must be a boolean.'
            );
        }

        updates.is_available = body.is_available;
    }

    req.body = updates;

    next();
}

// ---------------------------------------------------------------------------
// Exports
// ---------------------------------------------------------------------------

export {
    validateSupplierId,
    validateProductIdParam,

    validateCreateSupplier,
    validateUpdateSupplier,
    validateSupplierExists,

    validatePaginationQuery,
    validateSearchSupplierQuery,
    validateFilterSupplierQuery,
    validateSortSupplierQuery,
    validateAdvancedSearchSupplierQuery,

    validateAddSupplierProduct,
    validateUpdateSupplierProduct
};
