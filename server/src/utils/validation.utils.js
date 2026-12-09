
/**
 * MediSupply - Shared Validation Utilities
 *
 * Purpose:
 * Reusable validation and normalization functions
 * for users, organizations, products, RFQs,
 * quotations, suppliers and documents.
 *
 * Important:
 * - These functions validate input only.
 * - They do not check database existence.
 * - They do not perform authentication or authorization.
 */


export const REGEX = {

    // ========================================================
    // AUTHENTICATION
    // ========================================================

    EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,

    // Indian mobile number, with or without +91.
    PHONE: /^(?:\+91[- ]?)?[6-9]\d{9}$/,

    // Minimum 8, maximum 128 characters.
    // At least one uppercase, lowercase and digit.
    PASSWORD: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[\S]{8,128}$/,

    USERNAME: /^[a-zA-Z0-9_]{3,20}$/,

    // ========================================================
    // PERSONAL AND ORGANIZATION DETAILS
    // ========================================================

    NAME: /^[\p{L}\p{M}]+(?:[ '\u2019.-][\p{L}\p{M}]+)*$/u,

    ORGANIZATION_NAME: /^[\p{L}\p{M}0-9&().,'’ -]+$/u,

    // ========================================================
    // NUMERIC AND TEXT FORMATS
    // ========================================================

    ONLY_NUMBERS: /^[0-9]+$/,

    ONLY_LETTERS: /^[a-zA-Z]+$/,

    ALPHANUMERIC: /^[a-zA-Z0-9]+$/,

    ALPHANUMERIC_WITH_SPACES: /^[a-zA-Z0-9 ]+$/,

    NO_WHITESPACE: /^\S+$/,

    // ========================================================
    // INDIAN ADDRESS DETAILS
    // ========================================================

    PINCODE: /^[1-9][0-9]{5}$/,

    // ========================================================
    // PRODUCT AND PROCUREMENT
    // ========================================================

    SKU: /^[A-Za-z0-9][A-Za-z0-9._/-]{0,49}$/,

    CURRENCY_CODE: /^[A-Z]{3}$/,

    UNIT: /^[A-Za-z0-9][A-Za-z0-9._/-]{0,49}$/,

    // ========================================================
    // IDENTIFIERS
    // ========================================================

    POSITIVE_INTEGER: /^[1-9]\d*$/,

    NON_NEGATIVE_INTEGER: /^(0|[1-9]\d*)$/,

    UUID: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,

    // ========================================================
    // URL
    // ========================================================

    URL: /^https?:\/\/\S+$/i

};


// ============================================================
// 1. GENERAL VALUE VALIDATION
// ============================================================

export const isDefined = (value) => {
    return value !== undefined && value !== null;
};

export const isEmpty = (value) => {
    if (value === undefined || value === null) return true;

    if (typeof value === 'string') {
        return value.trim().length === 0;
    }

    if (Array.isArray(value)) {
        return value.length === 0;
    }

    if (isPlainObject(value)) {
        return Object.keys(value).length === 0;
    }

    return false;
};

export const isString = (value) => {
    return typeof value === 'string';
};

export const isNumber = (value) => {
    return typeof value === 'number' && Number.isFinite(value);
};

export const isBoolean = (value) => {
    return typeof value === 'boolean';
};

export const isArray = (value) => {
    return Array.isArray(value);
};

export const isPlainObject = (value) => {
    if (value === null || typeof value !== 'object') {
        return false;
    }

    const prototype = Object.getPrototypeOf(value);

    return prototype === Object.prototype || prototype === null;
};

export const hasProperty = (object, key) => {
    return (
        isPlainObject(object) &&
        Object.prototype.hasOwnProperty.call(object, key)
    );
};


// ============================================================
// 2. STRING VALIDATION
// ============================================================

export const isValidString = (value) => {
    return isString(value) && value.trim().length > 0;
};

export const isValidLength = (value, min, max) => {
    if (!isString(value)) return false;

    if (!Number.isInteger(min) || !Number.isInteger(max)) {
        return false;
    }

    if (min < 0 || max < min) return false;

    const length = value.trim().length;

    return length >= min && length <= max;
};

export const isValidEmail = (value) => {
    if (!isString(value)) return false;

    const email = value.trim();

    if (email.length > 254) return false;

    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

export const isValidPhone = (value) => {
    if (!isString(value)) return false;

    // E.164 international phone format.
    return /^\+[1-9]\d{7,14}$/.test(value.trim());
};

export const isValidUrl = (value) => {
    if (!isString(value)) return false;

    try {
        const url = new URL(value);

        return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
        return false;
    }
};

export const isValidUuid = (value) => {
    if (!isString(value)) return false;

    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
};

export const isValidEnum = (value, allowedValues) => {
    return (
        isDefined(value) &&
        Array.isArray(allowedValues) &&
        allowedValues.includes(value)
    );
};

export const isValidRegex = (value, regex) => {
    return (
        isString(value) &&
        regex instanceof RegExp &&
        regex.test(value)
    );
};


// ============================================================
// 3. NUMERIC VALIDATION
// ============================================================

export const isValidPositiveNumber = (value) => {
    return isNumber(value) && value > 0;
};

export const isValidNonNegativeNumber = (value) => {
    return isNumber(value) && value >= 0;
};

export const isValidInteger = (value) => {
    return Number.isSafeInteger(value);
};

export const isValidPositiveInteger = (value) => {
    return Number.isSafeInteger(value) && value > 0;
};

export const isWithinRange = (value, min, max) => {
    return (
        isNumber(value) &&
        isNumber(min) &&
        isNumber(max) &&
        min <= max &&
        value >= min &&
        value <= max
    );
};

export const isValidPercentage = (value) => {
    return isWithinRange(value, 0, 100);
};


// ============================================================
// 4. DATABASE ID VALIDATION
// ============================================================

const MAX_BIGINT = 9223372036854775807n;

export const isValidPositiveId = (value) => {
    if (typeof value === 'number') {
        if (!Number.isSafeInteger(value) || value <= 0) {
            return false;
        }

        value = String(value);
    }

    if (typeof value !== 'string') return false;

    if (!/^[1-9]\d*$/.test(value)) return false;

    try {
        return BigInt(value) <= MAX_BIGINT;
    } catch {
        return false;
    }
};


// ============================================================
// 5. DATE AND TIME VALIDATION
// ============================================================

export const isValidDate = (value) => {
    if (!(value instanceof Date) && !isString(value)) {
        return false;
    }

    const date = new Date(value);

    return !Number.isNaN(date.getTime());
};

export const isFutureDate = (value) => {
    if (!isValidDate(value)) return false;

    return new Date(value).getTime() > Date.now();
};

export const isPastDate = (value) => {
    if (!isValidDate(value)) return false;

    return new Date(value).getTime() < Date.now();
};

export const isValidDateRange = (start, end) => {
    if (!isValidDate(start) || !isValidDate(end)) {
        return false;
    }

    return new Date(end).getTime() > new Date(start).getTime();
};

export const isValidISODate = (value) => {
    if (!isString(value)) return false;

    const date = new Date(value);

    return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString() === value
    );
};


// ============================================================
// 6. OBJECT VALIDATION
// ============================================================

export const hasRequiredFields = (object, fields) => {
    if (!isPlainObject(object) || !Array.isArray(fields)) {
        return false;
    }

    return fields.every((field) => {
        return hasProperty(object, field) && !isEmpty(object[field]);
    });
};

export const hasOnlyAllowedFields = (object, allowedFields) => {
    if (!isPlainObject(object) || !Array.isArray(allowedFields)) {
        return false;
    }

    return Object.keys(object).every((key) => {
        return allowedFields.includes(key);
    });
};


// ============================================================
// 7. ARRAY VALIDATION
// ============================================================

export const isValidArrayLength = (value, min, max) => {
    if (!Array.isArray(value)) return false;

    if (!Number.isInteger(min) || !Number.isInteger(max)) {
        return false;
    }

    return (
        min >= 0 &&
        max >= min &&
        value.length >= min &&
        value.length <= max
    );
};

export const isArrayOfStrings = (value) => {
    return Array.isArray(value) && value.every(isString);
};

export const isArrayOfNumbers = (value) => {
    return Array.isArray(value) && value.every(isNumber);
};

export const isValidObjectArray = (value) => {
    return Array.isArray(value) && value.every(isPlainObject);
};

export const hasUniqueValues = (value) => {
    if (!Array.isArray(value)) return false;

    return new Set(value).size === value.length;
};


// ============================================================
// 8. NORMALIZATION
// ============================================================

export const normalizeString = (value) => {
    if (!isString(value)) return value;

    return value.trim();
};

export const normalizeEmail = (value) => {
    if (!isString(value)) return value;

    return value.trim().toLowerCase();
};

export const normalizeEnum = (value) => {
    if (!isString(value)) return value;

    return value.trim().toLowerCase();
};

export const normalizeSearchQuery = (value) => {
    if (!isString(value)) return value;

    return value.trim().replace(/\s+/g, ' ');
};

export const normalizePhone = (value) => {
    if (!isString(value)) return value;

    return value.trim().replace(/[\s()-]/g, '');
};


// 