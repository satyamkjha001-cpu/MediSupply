
import { productExists } from './product.service.js';

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

// Allowed values for dosage_form (matches what the DB column stores).
const DOSAGE_FORMS = [
    'tablet', 'capsule', 'injection', 'syrup', 'cream', 'ointment',
    'drops', 'inhaler', 'patch', 'powder', 'solution', 'suspension',
    'gel', 'suppository', 'lozenge', 'other',
];

// DB column lengths
const MAX_NAME         = 255;
const MAX_GENERIC_NAME = 255;
const MAX_MANUFACTURER = 255;
const MAX_STRENGTH     = 100;
const MAX_DOSAGE_FORM  = 100;
const MAX_PACK_SIZE    = 100;

// Valid Postgres BIGINT id range
const ID_REGEX = /^[1-9]\d*$/;
const MAX_ID   = 9007199254740991; // Number.MAX_SAFE_INTEGER — covers BIGINT range


// ─────────────────────────────────────────────────────────────────────────────
// Shared helpers
// ─────────────────────────────────────────────────────────────────────────────

const badRequest = (res, errorCode, message) =>
    res.status(400).json({ success: false, statusCode: 400, errorCode, message });

const isEmpty = (value) =>
    value === undefined || value === null || value === '';

const isValidText = (v, maxLen) =>
    typeof v === 'string' && v.trim().length >= 2 && v.trim().length <= maxLen;


// ─────────────────────────────────────────────────────────────────────────────
// ID validator (used as middleware before /:id routes)
// ─────────────────────────────────────────────────────────────────────────────

function validateProductId(req, res, next) {
    const { id } = req.params;
    const numericId = Number(id);

    if (!ID_REGEX.test(id) || !Number.isSafeInteger(numericId) || numericId > MAX_ID) {
        return badRequest(
            res,
            'INVALID_PRODUCT_ID',
            'Invalid product ID. It must be a positive integer.'
        );
    }

    next();
}


// ─────────────────────────────────────────────────────────────────────────────
// CREATE validator
// Required:  name
// Optional:  generic_name, manufacturer, strength, dosage_form,
//            pack_size, description
// ─────────────────────────────────────────────────────────────────────────────

function validateCreateProduct(req, res, next) {
    const {
        name,
        generic_name,
        manufacturer,
        strength,
        dosage_form,
        pack_size,
        description,
    } = req.body ?? {};

    // --- Required fields ---
    if (!isValidText(name, MAX_NAME)) {
        return badRequest(
            res,
            'INVALID_PRODUCT_NAME',
            'Product name is required and must be between 2 and 255 characters.'
        );
    }

    // --- Optional with format rules ---
    if (!isEmpty(generic_name) && !isValidText(generic_name, MAX_GENERIC_NAME)) {
        return badRequest(
            res,
            'INVALID_GENERIC_NAME',
            'Generic name must be between 2 and 255 characters.'
        );
    }

    if (!isEmpty(manufacturer) && !isValidText(manufacturer, MAX_MANUFACTURER)) {
        return badRequest(
            res,
            'INVALID_MANUFACTURER',
            'Manufacturer must be between 2 and 255 characters.'
        );
    }

    if (!isEmpty(strength) && !isValidText(strength, MAX_STRENGTH)) {
        return badRequest(
            res,
            'INVALID_STRENGTH',
            'Strength must be between 2 and 100 characters (e.g. "500mg", "10mg/5ml").'
        );
    }

    if (!isEmpty(dosage_form)) {
        const normalised = String(dosage_form).trim().toLowerCase();
        if (!DOSAGE_FORMS.includes(normalised)) {
            return badRequest(
                res,
                'INVALID_DOSAGE_FORM',
                `Dosage form must be one of: ${DOSAGE_FORMS.join(', ')}.`
            );
        }
    }

    if (!isEmpty(pack_size) && !isValidText(pack_size, MAX_PACK_SIZE)) {
        return badRequest(
            res,
            'INVALID_PACK_SIZE',
            'Pack size must be between 2 and 100 characters (e.g. "10 tablets/strip").'
        );
    }

    // description: no length enforcement beyond the DB TEXT type (unlimited),
    // but we do trim it.

    // --- Sanitise and replace req.body so the controller only sees clean data ---
    req.body = {
        name:         name.trim(),
        generic_name: isEmpty(generic_name)  ? null : String(generic_name).trim(),
        manufacturer: isEmpty(manufacturer)  ? null : String(manufacturer).trim(),
        strength:     isEmpty(strength)      ? null : String(strength).trim(),
        dosage_form:  isEmpty(dosage_form)   ? null : String(dosage_form).trim().toLowerCase(),
        pack_size:    isEmpty(pack_size)     ? null : String(pack_size).trim(),
        description:  isEmpty(description)   ? null : String(description).trim(),
    };

    next();
}


// ─────────────────────────────────────────────────────────────────────────────
// UPDATE validator
// At least one of the allowed fields must be present.
// ─────────────────────────────────────────────────────────────────────────────

function validateUpdateProduct(req, res, next) {
    const body          = req.body ?? {};
    const allowedFields = [
        'name', 'generic_name', 'manufacturer',
        'strength', 'dosage_form', 'pack_size', 'description',
    ];

    const hasFields = allowedFields.some(f => Object.hasOwn(body, f));
    if (!hasFields) {
        return badRequest(
            res,
            'NO_FIELDS_TO_UPDATE',
            'At least one valid field must be provided for update.'
        );
    }

    const updates = {};

    if (Object.hasOwn(body, 'name')) {
        if (!isValidText(body.name, MAX_NAME)) {
            return badRequest(
                res,
                'INVALID_PRODUCT_NAME',
                'Product name must be between 2 and 255 characters.'
            );
        }
        updates.name = body.name.trim();
    }

    if (Object.hasOwn(body, 'generic_name')) {
        if (!isEmpty(body.generic_name) && !isValidText(body.generic_name, MAX_GENERIC_NAME)) {
            return badRequest(
                res,
                'INVALID_GENERIC_NAME',
                'Generic name must be between 2 and 255 characters.'
            );
        }
        updates.generic_name = isEmpty(body.generic_name) ? null : String(body.generic_name).trim();
    }

    if (Object.hasOwn(body, 'manufacturer')) {
        if (!isEmpty(body.manufacturer) && !isValidText(body.manufacturer, MAX_MANUFACTURER)) {
            return badRequest(
                res,
                'INVALID_MANUFACTURER',
                'Manufacturer must be between 2 and 255 characters.'
            );
        }
        updates.manufacturer = isEmpty(body.manufacturer) ? null : String(body.manufacturer).trim();
    }

    if (Object.hasOwn(body, 'strength')) {
        if (!isEmpty(body.strength) && !isValidText(body.strength, MAX_STRENGTH)) {
            return badRequest(
                res,
                'INVALID_STRENGTH',
                'Strength must be between 2 and 100 characters.'
            );
        }
        updates.strength = isEmpty(body.strength) ? null : String(body.strength).trim();
    }

    if (Object.hasOwn(body, 'dosage_form')) {
        if (!isEmpty(body.dosage_form)) {
            const normalised = String(body.dosage_form).trim().toLowerCase();
            if (!DOSAGE_FORMS.includes(normalised)) {
                return badRequest(
                    res,
                    'INVALID_DOSAGE_FORM',
                    `Dosage form must be one of: ${DOSAGE_FORMS.join(', ')}.`
                );
            }
            updates.dosage_form = normalised;
        } else {
            updates.dosage_form = null;
        }
    }

    if (Object.hasOwn(body, 'pack_size')) {
        if (!isEmpty(body.pack_size) && !isValidText(body.pack_size, MAX_PACK_SIZE)) {
            return badRequest(
                res,
                'INVALID_PACK_SIZE',
                'Pack size must be between 2 and 100 characters.'
            );
        }
        updates.pack_size = isEmpty(body.pack_size) ? null : String(body.pack_size).trim();
    }

    if (Object.hasOwn(body, 'description')) {
        updates.description = isEmpty(body.description) ? null : String(body.description).trim();
    }

    // Only the validated, sanitised fields reach the controller.
    req.body = updates;
    next();
}


// ─────────────────────────────────────────────────────────────────────────────
// Existence check (async — used before PUT and DELETE)
// ─────────────────────────────────────────────────────────────────────────────

async function validateProductExists(req, res, next) {
    try {
        const exists = await productExists(Number(req.params.id));

        if (!exists) {
            return res.status(404).json({
                success:    false,
                statusCode: 404,
                errorCode:  'PRODUCT_NOT_FOUND',
                message:    'Product does not exist.',
            });
        }

        next();
    } catch (error) {
        next(error);
    }
}


export {
    validateProductId,
    validateCreateProduct,
    validateUpdateProduct,
    validateProductExists,
};
