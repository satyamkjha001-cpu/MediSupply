import {
    isValidPositiveId,
    isPlainObject,
    isValidString,
    isValidLength,
    isValidEnum,
    isValidPositiveNumber,
    isFutureDate,
    isValidArrayLength,
    hasOnlyAllowedFields,
    normalizeString
} from '../../../utils/validation.utils.js';

import {
    badRequest
} from '../../../utils/error.utils.js';


// ============================================================
// 1. ALLOWED REQUEST FIELDS
// ============================================================

// Fields accepted when creating an RFQ.
const allowedFields = [
    'title',
    'description',
    'visibility',
    'delivery_location',
    'currency',
    'submission_deadline',
    'items'
];

// Fields accepted inside each RFQ item.
const allowedItemFields = [
    'product_id',
    'product_name',
    'required_quantity',
    'unit',
    'specifications'
];


// ============================================================
// 2. ORGANIZATION ID VALIDATOR
// ============================================================

export const validateOrganizationId = (req, res, next) => {

    // Extract organization ID from URL parameters.
    const id = req.params.organizationId;

    // Validate PostgreSQL BIGINT ID.
    if (!isValidPositiveId(id)) {
        return next(
            badRequest(
                'Invalid organization ID.',
                'INVALID_ORGANIZATION_ID'
            )
        );
    }

    next();
};


// ============================================================
// 3. CREATE RFQ VALIDATOR
// ============================================================

export const validateCreateRfq = (req, res, next) => {

    // Request body must be a plain object.
    if (!isPlainObject(req.body)) {
        return next(
            badRequest(
                'Invalid request body.',
                'INVALID_REQUEST_BODY'
            )
        );
    }

    // Reject fields that are not part of the RFQ API.
    if (!hasOnlyAllowedFields(req.body, allowedFields)) {
        return next(
            badRequest(
                'Request contains unknown fields.',
                'UNKNOWN_RFQ_FIELDS'
            )
        );
    }

    // Extract request parameters and apply defaults.
    let {
        title,
        description,
        visibility = 'public',
        delivery_location,
        currency = 'INR',
        submission_deadline,
        items
    } = req.body;


    // --------------------------------------------------------
    // A. TITLE VALIDATION
    // --------------------------------------------------------

    if ( !isValidString(title) || !isValidLength(title, 5, 200)) {
        return next(
            badRequest(
                'Title must contain between 5 and 200 characters.',
                'INVALID_RFQ_TITLE'
            )
        );
    }

    title = normalizeString(title);


    // --------------------------------------------------------
    // B. DESCRIPTION VALIDATION (OPTIONAL)
    // --------------------------------------------------------

    if (description !== undefined) {

        if ( !isValidString(description) || !isValidLength(description, 1, 5000)) {
            return next(
                badRequest(
                    'Description must contain between 1 and 5000 characters.',
                    'INVALID_RFQ_DESCRIPTION'
                )
            );
        }

        description = normalizeString(description);
    }


    // --------------------------------------------------------
    // C. VISIBILITY VALIDATION
    // --------------------------------------------------------

    if (!isValidEnum(visibility, ['public', 'private'])) {
        return next(
            badRequest(
                'Visibility must be public or private.',
                'INVALID_RFQ_VISIBILITY'
            )
        );
    }


    // --------------------------------------------------------
    // D. DELIVERY LOCATION VALIDATION (OPTIONAL)
    // --------------------------------------------------------

    if (delivery_location !== undefined) {

        if ( !isValidString(delivery_location) || !isValidLength(delivery_location, 1, 500) ) {
            return next(
                badRequest(
                    'Delivery location must not exceed 500 characters.',
                    'INVALID_RFQ_DELIVERY_LOCATION'
                )
            );
        }

        delivery_location = normalizeString(delivery_location);
    }


    // --------------------------------------------------------
    // E. CURRENCY VALIDATION
    // --------------------------------------------------------

    // Currency must contain exactly three alphabetic characters.
    if ( typeof currency !== 'string' || !/^[A-Za-z]{3}$/.test(currency.trim()) ) {
        return next(
            badRequest(
                'Currency must be a valid three-letter currency code.',
                'INVALID_RFQ_CURRENCY'
            )
        );
    }

    currency = currency.trim().toUpperCase();


    // --------------------------------------------------------
    // F. SUBMISSION DEADLINE VALIDATION
    // --------------------------------------------------------

    if (!isFutureDate(submission_deadline)) {
        return next(
            badRequest(
                'Submission deadline must be a valid future date.',
                'INVALID_RFQ_SUBMISSION_DEADLINE'
            )
        );
    }


    // --------------------------------------------------------
    // G. RFQ ITEMS ARRAY VALIDATION
    // --------------------------------------------------------

    if (!isValidArrayLength(items, 1, 100)) {
        return next(
            badRequest(
                'RFQ must contain between 1 and 100 items.',
                'INVALID_RFQ_ITEMS'
            )
        );
    }


    // --------------------------------------------------------
    // H. INDIVIDUAL RFQ ITEM VALIDATION
    // --------------------------------------------------------

    const normalizedItems = [];

    for (const item of items) {

        // Every item must be a plain object.
        if (!isPlainObject(item)) {
            return next(
                badRequest( 'Each RFQ item must be an object.', 'INVALID_RFQ_ITEM' )
            );
        }

        // Reject unexpected item properties.
        if (!hasOnlyAllowedFields(item, allowedItemFields)) {
            return next(
                badRequest( 'RFQ item contains unknown fields.', 'INVALID_RFQ_ITEM_FIELDS' )
            );
        }

        let { product_id, product_name, required_quantity, unit, specifications } = item;


        // ----------------------------------------------------
        // PRODUCT ID / PRODUCT NAME
        // ----------------------------------------------------

        // Require exactly one product reference method.
        const hasProductId = product_id !== undefined;
        const hasProductName = product_name !== undefined;

        if (hasProductId === hasProductName) {
            return next(
                badRequest( 'Provide either product_id or product_name, not both.', 'INVALID_RFQ_ITEM_PRODUCT_REFERENCE' )
            );
        }

        // Validate existing product ID.
        if ( hasProductId && !isValidPositiveId(product_id) ) {
            return next( badRequest( 'Invalid product ID.', 'INVALID_RFQ_ITEM_PRODUCT_ID' ) );
        }

        // Validate free-text product name.
        if (hasProductName) {

            if ( !isValidString(product_name) || !isValidLength(product_name, 1, 200) ) {
                return next(
                    badRequest(
                        'Product name must contain between 1 and 200 characters.',
                        'INVALID_RFQ_ITEM_PRODUCT_NAME'
                    )
                );
            }

            product_name = normalizeString(product_name);
        }


        // ----------------------------------------------------
        // REQUIRED QUANTITY
        // ----------------------------------------------------

        if (!isValidPositiveNumber(required_quantity)) {
            return next(
                badRequest(
                    'Required quantity must be a positive number.',
                    'INVALID_RFQ_ITEM_REQUIRED_QUANTITY'
                )
            );
        }


        // ----------------------------------------------------
        // UNIT (OPTIONAL)
        // ----------------------------------------------------

        if (unit !== undefined) {

            if (
                !isValidString(unit) ||
                !isValidLength(unit, 1, 50)
            ) {
                return next(
                    badRequest(
                        'Unit must contain between 1 and 50 characters.',
                        'INVALID_RFQ_ITEM_UNIT'
                    )
                );
            }

            unit = normalizeString(unit);
        }


        // ----------------------------------------------------
        // SPECIFICATIONS (OPTIONAL JSON OBJECT)
        // ----------------------------------------------------

        if ( specifications !== undefined && !isPlainObject(specifications) ) {
            return next(
                badRequest(
                    'Specifications must be a valid object.',
                    'INVALID_RFQ_ITEM_SPECIFICATIONS'
                )
            );
        }


        // Add validated and normalized item.
        normalizedItems.push({
            ...(hasProductId ? { product_id } : { product_name }),
            required_quantity,
            ...(unit !== undefined ? { unit } : {}),
            ...(specifications !== undefined ? { specifications } : {})
        });
    }


    // --------------------------------------------------------
    // I. UPDATE REQUEST BODY WITH NORMALIZED VALUES
    // --------------------------------------------------------

    req.body = {
        title,
        ...(description !== undefined ? { description } : {}),
        visibility,
        ...(delivery_location !== undefined ? { delivery_location } : {}),
        currency,
        submission_deadline,
        items: normalizedItems
    };

    next();
};


// ============================================================
// 4. RFQ ID VALIDATOR
// ============================================================

export const validateRfqId = (req, res, next) => {

    // Our planned GET endpoint uses /rfqs/:id.
    const id = req.params.id;

    if (!isValidPositiveId(id)) {
        return next(
            badRequest(
                'Invalid RFQ ID.',
                'INVALID_RFQ_ID'
            )
        );
    }

    next();
};


export const validateEditRfq = (req, res, next) =>
    validateCreateRfq(req, res, next);


export const validateSupplierDiscovery = (req, res, next) => {
    const organizationId = req.query.supplier_organization_id;
    if (!isValidPositiveId(organizationId)) {
        return next(
            badRequest(
                'Invalid supplier organization ID.',
                'INVALID_SUPPLIER_ORGANIZATION_ID'
            )
        );
    }
    next();
};


export const validateCreateInvitation = (req, res, next) => {
    if (
        !isPlainObject(req.body) ||
        !isValidPositiveId(req.body.supplier_organization_id)
    ) {
        return next(
            badRequest(
                'A valid supplier organization ID is required.',
                'INVALID_SUPPLIER_ORGANIZATION_ID'
            )
        );
    }
    next();
};


export const validateInvitationId = (req, res, next) => {
    if (!isValidPositiveId(req.params.invitationId)) {
        return next(
            badRequest(
                'Invalid invitation ID.',
                'INVALID_RFQ_INVITATION_ID'
            )
        );
    }
    next();
};


export const validateNotificationId = (req, res, next) => {
    if (!isValidPositiveId(req.params.notificationId)) {
        return next(
            badRequest(
                'Invalid notification ID.',
                'INVALID_NOTIFICATION_ID'
            )
        );
    }
    next();
};


export const validateInvitationStatus = (req, res, next) => {
    if (
        !isPlainObject(req.body) ||
        !isValidEnum(req.body.status, ['accepted', 'declined'])
    ) {
        return next(
            badRequest(
                'Invitation status must be accepted or declined.',
                'INVALID_RFQ_INVITATION_STATUS'
            )
        );
    }
    next();
};
