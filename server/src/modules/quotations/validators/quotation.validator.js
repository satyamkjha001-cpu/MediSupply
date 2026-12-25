import {
    isDefined,
    isPlainObject,
    isValidPositiveId,
    isValidPositiveNumber,
    hasOnlyAllowedFields,
    isValidString,
    isValidLength,
    isValidEnum
} from '../../../utils/validation.utils.js';
import { badRequest } from '../../../utils/error.utils.js';

const isValidCurrency = (value) =>
    typeof value === 'string' && /^[A-Za-z]{3}$/.test(value.trim());

const validateOfferItems = (items, req, next) => {
    if (!Array.isArray(items) || items.length < 1 || items.length > 100) {
        next(badRequest(
            'A quotation version must contain between 1 and 100 items.',
            'INVALID_QUOTATION_ITEMS'
        ));
        return false;
    }

    const seen = new Set();
    for (const item of items) {
        if (!isPlainObject(item)) {
            next(badRequest(
                'Each quotation item must be an object.',
                'INVALID_QUOTATION_ITEM'
            ));
            return false;
        }
        if (!hasOnlyAllowedFields(item, [
            'rfq_item_id',
            'offered_quantity',
            'unit_price',
            'currency',
            'tax_percent',
            'lead_time_days'
        ])) {
            next(badRequest(
                'Quotation item contains unknown fields.',
                'INVALID_QUOTATION_ITEM_FIELDS'
            ));
            return false;
        }

        if (!isValidPositiveId(item.rfq_item_id)) {
            next(badRequest(
                'Invalid RFQ item ID.',
                'INVALID_RFQ_ITEM_ID'
            ));
            return false;
        }
        if (seen.has(String(item.rfq_item_id))) {
            next(badRequest(
                'Duplicate RFQ item offers are not allowed.',
                'DUPLICATE_QUOTATION_ITEM'
            ));
            return false;
        }
        seen.add(String(item.rfq_item_id));

        if (!isValidPositiveNumber(item.offered_quantity)) {
            next(badRequest(
                'Offered quantity must be a positive number.',
                'INVALID_OFFERED_QUANTITY'
            ));
            return false;
        }

        if (
            typeof item.unit_price !== 'number' ||
            !Number.isFinite(item.unit_price) ||
            item.unit_price < 0
        ) {
            next(badRequest(
                'Unit price must be zero or a positive number.',
                'INVALID_UNIT_PRICE'
            ));
            return false;
        }

        if (!isValidCurrency(item.currency)) {
            next(badRequest(
                'Quotation item currency must be a three-letter code.',
                'INVALID_QUOTATION_CURRENCY'
            ));
            return false;
        }

        if (
            item.tax_percent !== undefined &&
            (
                typeof item.tax_percent !== 'number' ||
                !Number.isFinite(item.tax_percent) ||
                item.tax_percent < 0
            )
        ) {
            next(badRequest(
                'Tax percent must be zero or positive.',
                'INVALID_TAX_PERCENT'
            ));
            return false;
        }

        if (
            item.lead_time_days !== undefined &&
            item.lead_time_days !== null &&
            (
                !Number.isInteger(item.lead_time_days) ||
                item.lead_time_days < 0
            )
        ) {
            next(badRequest(
                'Lead time days must be a non-negative integer.',
                'INVALID_LEAD_TIME_DAYS'
            ));
            return false;
        }
    }
    return true;
};

export const validateQuotationId = (req, res, next) => {
    if (!isValidPositiveId(req.params.id)) {
        return next(badRequest('Invalid quotation ID.', 'INVALID_QUOTATION_ID'));
    }
    next();
};

export const validateRfqIdParam = (req, res, next) => {
    if (!isValidPositiveId(req.params.id)) {
        return next(badRequest('Invalid RFQ ID.', 'INVALID_RFQ_ID'));
    }
    next();
};

export const validateSupplierOrganizationQuery = (req, res, next) => {
    if (!isValidPositiveId(req.query.supplier_organization_id)) {
        return next(badRequest(
            'A valid supplier organization ID is required.',
            'INVALID_SUPPLIER_ORGANIZATION_ID'
        ));
    }
    next();
};

export const validateQuotationIdParam = (req, res, next) => {
    if (!isValidPositiveId(req.params.quotationId)) {
        return next(badRequest(
            'Invalid quotation ID.',
            'INVALID_QUOTATION_ID'
        ));
    }
    next();
};

export const validateVersionId = (req, res, next) => {
    if (!isValidPositiveId(req.params.versionId)) {
        return next(badRequest(
            'Invalid quotation version ID.',
            'INVALID_QUOTATION_VERSION_ID'
        ));
    }
    next();
};

export const validateCreateQuotation = (req, res, next) => {
    if (!isPlainObject(req.body)) {
        return next(badRequest('Invalid request body.', 'INVALID_REQUEST_BODY'));
    }
    if (!hasOnlyAllowedFields(req.body, [
        'supplier_organization_id',
        'notes',
        'valid_until',
        'items'
    ])) {
        return next(badRequest(
            'Request contains unknown fields.',
            'UNKNOWN_QUOTATION_FIELDS'
        ));
    }
    if (!isValidPositiveId(req.body.supplier_organization_id)) {
        return next(badRequest(
            'A valid supplier organization ID is required.',
            'INVALID_SUPPLIER_ORGANIZATION_ID'
        ));
    }
    if (
        isDefined(req.body.notes) &&
        (!isValidString(req.body.notes) ||
            !isValidLength(req.body.notes, 1, 5000))
    ) {
        return next(badRequest(
            'Notes must contain between 1 and 5000 characters.',
            'INVALID_QUOTATION_NOTES'
        ));
    }
    if (
        isDefined(req.body.valid_until) &&
        (
            typeof req.body.valid_until !== 'string' ||
            Number.isNaN(new Date(req.body.valid_until).getTime())
        )
    ) {
        return next(badRequest(
            'Valid until must be a valid date.',
            'INVALID_QUOTATION_VALID_UNTIL'
        ));
    }
    if (!validateOfferItems(req.body.items, req, next)) return;
    next();
};

export const validateRevision = (req, res, next) => {
    if (!isPlainObject(req.body)) {
        return next(badRequest('Invalid request body.', 'INVALID_REQUEST_BODY'));
    }
    if (!hasOnlyAllowedFields(req.body, ['notes', 'valid_until', 'items'])) {
        return next(badRequest(
            'Request contains unknown fields.',
            'UNKNOWN_QUOTATION_REVISION_FIELDS'
        ));
    }
    if (
        isDefined(req.body.notes) &&
        (!isValidString(req.body.notes) ||
            !isValidLength(req.body.notes, 1, 5000))
    ) {
        return next(badRequest(
            'Notes must contain between 1 and 5000 characters.',
            'INVALID_QUOTATION_NOTES'
        ));
    }
    if (
        isDefined(req.body.valid_until) &&
        (
            typeof req.body.valid_until !== 'string' ||
            Number.isNaN(new Date(req.body.valid_until).getTime())
        )
    ) {
        return next(badRequest(
            'Valid until must be a valid date.',
            'INVALID_QUOTATION_VALID_UNTIL'
        ));
    }
    if (req.body.items !== undefined) {
        if (!validateOfferItems(req.body.items, req, next)) return;
    } else {
        next();
        return;
    }
    next();
};

export const validateVersionPatch = (req, res, next) => {
    if (!isPlainObject(req.body)) {
        return next(badRequest('Invalid request body.', 'INVALID_REQUEST_BODY'));
    }
    if (!hasOnlyAllowedFields(req.body, ['notes', 'valid_until', 'items'])) {
        return next(badRequest(
            'Request contains unknown fields.',
            'UNKNOWN_QUOTATION_VERSION_FIELDS'
        ));
    }
    if (
        isDefined(req.body.notes) &&
        (!isValidString(req.body.notes) ||
            !isValidLength(req.body.notes, 1, 5000))
    ) {
        return next(badRequest(
            'Notes must contain between 1 and 5000 characters.',
            'INVALID_QUOTATION_NOTES'
        ));
    }
    if (
        isDefined(req.body.valid_until) &&
        (
            typeof req.body.valid_until !== 'string' ||
            Number.isNaN(new Date(req.body.valid_until).getTime())
        )
    ) {
        return next(badRequest(
            'Valid until must be a valid date.',
            'INVALID_QUOTATION_VALID_UNTIL'
        ));
    }
    if (!validateOfferItems(req.body.items, req, next)) return;
    next();
};

export const validateDecision = (req, res, next) => {
    if (
        !isPlainObject(req.body) ||
        !isValidEnum(req.body.decision, ['accepted', 'rejected'])
    ) {
        return next(badRequest(
            'Decision must be accepted or rejected.',
            'INVALID_QUOTATION_DECISION'
        ));
    }
    if (!hasOnlyAllowedFields(req.body, ['decision', 'reason'])) {
        return next(badRequest(
            'Request contains unknown fields.',
            'UNKNOWN_QUOTATION_DECISION_FIELDS'
        ));
    }
    if (
        req.body.reason !== undefined &&
        (!isValidString(req.body.reason) ||
            !isValidLength(req.body.reason, 1, 2000))
    ) {
        return next(badRequest(
            'Reason must contain between 1 and 2000 characters.',
            'INVALID_QUOTATION_DECISION_REASON'
        ));
    }
    next();
};

export const validateAcceptRejectDecision = (req, res, next) => {
    if (!isPlainObject(req.body)) {
        return next(badRequest('Invalid request body.', 'INVALID_REQUEST_BODY'));
    }
    if (!hasOnlyAllowedFields(req.body, ['quotation_version_id', 'reason'])) {
        return next(badRequest(
            'Request contains unknown fields.',
            'UNKNOWN_QUOTATION_DECISION_FIELDS'
        ));
    }
    if (!isValidPositiveId(req.body.quotation_version_id)) {
        return next(badRequest(
            'A valid quotation version ID is required.',
            'INVALID_QUOTATION_VERSION_ID'
        ));
    }
    if (
        req.body.reason !== undefined &&
        (!isValidString(req.body.reason) ||
            !isValidLength(req.body.reason, 1, 2000))
    ) {
        return next(badRequest(
            'Reason must contain between 1 and 2000 characters.',
            'INVALID_QUOTATION_DECISION_REASON'
        ));
    }
    next();
};
