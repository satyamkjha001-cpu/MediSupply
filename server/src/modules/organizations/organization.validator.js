import {
     organizationExists,
     isEmailTaken,
     isPhoneTaken
} from "./organization.service.js"

const NAME_REGEX = /^.{2,150}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+[1-9]\d{1,14}$/;
const ADDRESS_REGEX = /^.{5,200}$/;
const ID_REGEX = /^[1-9]\d*$/;
const MAX_ID = 2147483647; // max value of a Postgres INTEGER / SERIAL

// Helpers
const badRequest = (res, errorCode, message) =>
    res.status(400).json({
        success: false,
        statusCode: 400,
        errorCode,
        message
    });

const isEmpty = (value) =>
    value === undefined || value === null || value === '';

const isValidName = (v) => typeof v === 'string' && NAME_REGEX.test(v.trim());
const isValidEmail = (v) => typeof v === 'string' && EMAIL_REGEX.test(v.trim());
const isValidPhone = (v) => typeof v === 'string' && PHONE_REGEX.test(v.trim());
const isValidAddress = (v) => typeof v === 'string' && ADDRESS_REGEX.test(v.trim());

const ERRORS = {
    name: ['INVALID_ORGANIZATION_NAME', 'Organization name must be between 2 and 150 characters.'],
    email: ['INVALID_ORGANIZATION_EMAIL', 'Invalid organization email address.'],
    phone: ['INVALID_ORGANIZATION_PHONE', 'Phone number must use international E.164 format, e.g. +919876543210.'],
    address: ['INVALID_ORGANIZATION_ADDRESS', 'Address must be between 5 and 200 characters.']
};


// Validate organization ID
function validateOrganizationId(req, res, next) {
    const { id } = req.params;
    const numericId = Number(id);

    if (
        !ID_REGEX.test(id) ||
        !Number.isSafeInteger(numericId) ||
        numericId > MAX_ID
    ) {
        return badRequest(
            res,
            'INVALID_ORGANIZATION_ID',
            'Invalid organization ID. It must be a positive integer.'
        );
    }

    next();
}


// Validate organization creation
function validateCreateOrganization(req, res, next) {
    const { name, email, phone, address } = req.body ?? {};

    if (!isValidName(name)) return badRequest(res, ...ERRORS.name);
    if (!isValidEmail(email)) return badRequest(res, ...ERRORS.email);

    if (!isEmpty(phone) && !isValidPhone(phone)) {
        return badRequest(res, ...ERRORS.phone);
    }

    if (!isEmpty(address) && !isValidAddress(address)) {
        return badRequest(res, ...ERRORS.address);
    }

    // Save the cleaned values so the controller never sees raw input
    req.body = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: isEmpty(phone) ? null : phone.trim(),
        address: isEmpty(address) ? null : address.trim()
    };

    next();
}


// Validate organization update
function validateUpdateOrganization(req, res, next) {
    const body = req.body ?? {};
    const allowedFields = ['name', 'email', 'phone', 'address'];

    // hasOwn is used to check if the body has at least one of the allowed fields for update.

    const hasFields = allowedFields.some((field) => Object.hasOwn(body, field));

    if (!hasFields) {
        return badRequest(
            res,
            'NO_FIELDS_TO_UPDATE',
            'At least one field must be provided for update.'
        );
    }

    const updates = {};

    if (Object.hasOwn(body, 'name')) {
        if (!isValidName(body.name)) return badRequest(res, ...ERRORS.name);
        updates.name = body.name.trim();
    }

    if (Object.hasOwn(body, 'email')) {
        if (!isValidEmail(body.email)) return badRequest(res, ...ERRORS.email);
        updates.email = body.email.trim().toLowerCase();
    }

    if (Object.hasOwn(body, 'phone')) {
        if (isEmpty(body.phone)) {
            updates.phone = null; // clears the phone number
        } else if (isValidPhone(body.phone)) {
            updates.phone = body.phone.trim();
        } else {
            return badRequest(res, ...ERRORS.phone);
        }
    }

    if (Object.hasOwn(body, 'address')) {
        if (isEmpty(body.address)) {
            updates.address = null; // clears the address
        } else if (isValidAddress(body.address)) {
            updates.address = body.address.trim();
        } else {
            return badRequest(res, ...ERRORS.address);
        }
    }

    // Only the allowed, cleaned fields reach the controller
    req.body = updates;

    next();
}

async function validateOrganizationExists(req, res, next) {
  try {
    const exists = await organizationExists(Number(req.params.id));

    if (!exists) {
      return res.status(404).json({
        success: false,
        statusCode: 404,
        errorCode: 'ORGANIZATION_NOT_FOUND',
        message: 'Organization does not exist.'
      });
    }

    next();
  } catch (error) {
    next(error);
  }
}

async function validateUniqueOrganizationFields(req, res, next) {
  try {
    const id = req.params.id ? Number(req.params.id) : null;
    const { email, phone } = req.body ?? {};

    if (email !== undefined && await isEmailTaken(email, id)) {
      return res.status(409).json({
        success: false,
        statusCode: 409,
        errorCode: 'ORGANIZATION_EMAIL_ALREADY_EXISTS',
        message: 'This email is already used by another organization.'
      });
    }

    if (phone !== undefined && phone !== null && await isPhoneTaken(phone, id)) {
      return res.status(409).json({
        success: false,
        statusCode: 409,
        errorCode: 'ORGANIZATION_PHONE_ALREADY_EXISTS',
        message: 'This phone number is already used by another organization.'
      });
    }

    next();
  } catch (error) {
    next(error);
  }
}



export {
    validateOrganizationId,
    validateCreateOrganization,
    validateUpdateOrganization,
    validateOrganizationExists,
    validateUniqueOrganizationFields
};