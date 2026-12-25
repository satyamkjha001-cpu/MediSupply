
import dbPool from '../../../config/database.js';
import { checkPhoneNumberExist } from '../queries/auth.queries.js';
import AppError from '../../../utils/app-error.js';
import { HTTP_STATUS } from '../../../utils/constants.js';

const PHONE_REGEX = /^\+?[1-9]\d{7,14}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MIN_PASSWORD_LENGTH = 12;
const MAX_PASSWORD_LENGTH = 128;
const MIN_NAME_LENGTH = 1;
const MAX_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 254;

const ALLOWED_FIELDS = [
    'first_name',
    'last_name',
    'email',
    'password',
    'phone'
];

const sendValidationError = (res, message) => {
    throw new AppError(
        message,
        HTTP_STATUS.BAD_REQUEST,
        'VALIDATION_ERROR'
    );
};

const isPlainObject = (value) => {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) {
        return false;
    }

    const prototype = Object.getPrototypeOf(value);

    return prototype === Object.prototype || prototype === null;
};

const isValidName = (value) => {
    if (typeof value !== 'string') return false;

    const length = value.trim().length;

    return length >= MIN_NAME_LENGTH && length <= MAX_NAME_LENGTH;
};

// POST /api/auth/register
export const validateRegister = async (req, res, next) => {
    try {
        // 1. Validate request body
        if (!isPlainObject(req.body)) {
            return sendValidationError(
                res,
                'Request body must be a valid JSON object.'
            );
        }

        // 2. Reject unknown fields
        const unknownFields = Object.keys(req.body).filter(
            field => !ALLOWED_FIELDS.includes(field)
        );

        if (unknownFields.length > 0) {
            return sendValidationError(
                res,
                `Unknown fields: ${unknownFields.join(', ')}`
            );
        }

        const { first_name, last_name, email, password, phone } = req.body;

        // 3. Required fields
        if (
            first_name === undefined ||
            last_name === undefined ||
            email === undefined ||
            password === undefined
        ) {
            return sendValidationError(
                res,
                'First name, last name, email and password are required.'
            );
        }

        // 4. Validate names
        if (!isValidName(first_name)) {
            return sendValidationError(
                res,
                `First name must contain between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} characters.`
            );
        }

        if (!isValidName(last_name)) {
            return sendValidationError(
                res,
                `Last name must contain between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} characters.`
            );
        }

        // 5. Validate email
        if (typeof email !== 'string') {
            return sendValidationError(res, 'Email must be a valid string.');
        }

        const normalizedEmail = email.trim().toLowerCase();

        if (
            normalizedEmail.length > MAX_EMAIL_LENGTH ||
            !EMAIL_REGEX.test(normalizedEmail)
        ) {
            return sendValidationError(
                res,
                'Please provide a valid email address.'
            );
        }

        // 6. Validate password
        if (
            typeof password !== 'string' ||
            password.length < MIN_PASSWORD_LENGTH ||
            password.length > MAX_PASSWORD_LENGTH
        ) {
            return sendValidationError(
                res,
                `Password must contain between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`
            );
        }

        // 7. Validate phone format and uniqueness
        let normalizedPhone;

        if (phone !== undefined) {
            if (typeof phone !== 'string') {
                return sendValidationError(
                    res,
                    'Phone must be a valid string.'
                );
            }

            normalizedPhone = phone.trim();

            if (!PHONE_REGEX.test(normalizedPhone)) {
                return sendValidationError(
                    res,
                    'Phone must be a valid international phone number.'
                );
            }

            const phoneResult = await dbPool.query(
                checkPhoneNumberExist,
                [normalizedPhone]
            );

            if (phoneResult.rows[0].exists) {
                throw new AppError(
                    'This phone number is already registered.',
                    HTTP_STATUS.CONFLICT,
                    'PHONE_ALREADY_EXISTS'
                );
            }
        }

        // 8. Build validated request body
        const validatedBody = {
            first_name: first_name.trim(),
            last_name: last_name.trim(),
            email: normalizedEmail,
            password
        };

        if (normalizedPhone !== undefined) {
            validatedBody.phone = normalizedPhone;
        }

        req.validatedBody = validatedBody;

        return next();

    } catch (error) {
        return next(error);
    }
};

// POST /api/auth/login
export const validateLogin = (req, res, next) => {

    if (!isPlainObject(req.body)) {
        return sendValidationError(
            res,
            'Request body must be a valid JSON object.'
        );
    }

    const allowedLoginFields = ['email', 'password'];

    const unknownFields = Object.keys(req.body).filter(
        field => !allowedLoginFields.includes(field)
    );

    if (unknownFields.length > 0) {
        return sendValidationError(
            res,
            `Unknown fields: ${unknownFields.join(', ')}`
        );
    }

    const { email, password } = req.body;

    if (
        typeof email !== 'string' ||
        typeof password !== 'string'
    ) {
        return sendValidationError(
            res,
            'Email and password must be strings.'
        );
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (
        normalizedEmail.length > MAX_EMAIL_LENGTH ||
        !EMAIL_REGEX.test(normalizedEmail)
    ) {
        return sendValidationError(
            res,
            'Please provide a valid email address.'
        );
    }

    if (
        password.length < MIN_PASSWORD_LENGTH ||
        password.length > MAX_PASSWORD_LENGTH
    ) {
        return sendValidationError(
            res,
            'Invalid password format.'
        );
    }

    req.validatedBody = {
        email: normalizedEmail,
        password
    };

    return next();
};

// Shared by the public email-link endpoints: exactly the named string fields.
const requireStringFields = (body, fields) => {
    if (
        !isPlainObject(body) ||
        Object.keys(body).length !== fields.length ||
        fields.some((field) => typeof body[field] !== 'string')
    ) {
        sendValidationError(
            null,
            `Request body must contain only: ${fields.join(', ')}.`
        );
    }
};

const requireToken = (token) => {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
        throw new AppError(
            'This link is invalid or has expired. Request a new one.',
            HTTP_STATUS.BAD_REQUEST,
            'INVALID_OR_EXPIRED_TOKEN'
        );
    }
};

// POST /api/auth/verification-email and /api/auth/forgot-password
export const validateEmailRequest = (req, res, next) => {
    requireStringFields(req.body, ['email']);

    const email = req.body.email.trim().toLowerCase();

    if (email.length > MAX_EMAIL_LENGTH || !EMAIL_REGEX.test(email)) {
        sendValidationError(res, 'Please provide a valid email address.');
    }

    req.validatedBody = { email };
    return next();
};

// POST /api/auth/verify-email
export const validateVerifyEmail = (req, res, next) => {
    requireStringFields(req.body, ['token']);
    requireToken(req.body.token);

    req.validatedBody = { token: req.body.token };
    return next();
};

// POST /api/auth/reset-password
export const validatePasswordReset = (req, res, next) => {
    requireStringFields(req.body, ['token', 'password']);

    const { token, password } = req.body;
    requireToken(token);

    if (
        password.length < MIN_PASSWORD_LENGTH ||
        password.length > MAX_PASSWORD_LENGTH
    ) {
        sendValidationError(
            res,
            `Password must contain between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`
        );
    }

    req.validatedBody = { token, password };
    return next();
};
