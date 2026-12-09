    import AppError from './app-error.js';
import { HTTP_STATUS } from './constants.js';

// ============================================================
// HTTP ERROR HELPERS
// ============================================================

// 400 - Bad Request
export const badRequest = (
    message = 'Invalid request.',
    code = 'BAD_REQUEST'
) => {
    return new AppError(message, HTTP_STATUS.BAD_REQUEST, code);
};


// 401 - Unauthorized
export const unauthorized = (
    message = 'Authentication is required.',
    code = 'UNAUTHORIZED'
) => {
    return new AppError(message, HTTP_STATUS.UNAUTHORIZED, code);
};


// 403 - Forbidden
export const forbidden = (
    message = 'You do not have permission to perform this action.',
    code = 'FORBIDDEN'
) => {
    return new AppError(message, HTTP_STATUS.FORBIDDEN, code);
};


// 404 - Not Found
export const notFound = (
    message = 'Requested resource was not found.',
    code = 'NOT_FOUND'
) => {
    return new AppError(message, HTTP_STATUS.NOT_FOUND, code);
};


// 405 - Method Not Allowed
export const methodNotAllowed = (
    message = 'HTTP method is not allowed for this resource.',
    code = 'METHOD_NOT_ALLOWED'
) => {
    return new AppError(message, HTTP_STATUS.METHOD_NOT_ALLOWED, code);
};


// 409 - Conflict
export const conflict = (
    message = 'Request conflicts with the current resource state.',
    code = 'CONFLICT'
) => {
    return new AppError(message, HTTP_STATUS.CONFLICT, code);
};


// 410 - Gone
export const gone = (
    message = 'Requested resource is no longer available.',
    code = 'RESOURCE_GONE'
) => {
    return new AppError(message, HTTP_STATUS.GONE, code);
};


// 413 - Payload Too Large
export const payloadTooLarge = (
    message = 'Request payload is too large.',
    code = 'PAYLOAD_TOO_LARGE'
) => {
    return new AppError(message, HTTP_STATUS.PAYLOAD_TOO_LARGE, code);
};


// 415 - Unsupported Media Type
export const unsupportedMediaType = (
    message = 'Unsupported media type.',
    code = 'UNSUPPORTED_MEDIA_TYPE'
) => {
    return new AppError(
        message,
        HTTP_STATUS.UNSUPPORTED_MEDIA_TYPE,
        code
    );
};


// 422 - Unprocessable Entity
export const unprocessableEntity = (
    message = 'Request data could not be processed.',
    code = 'UNPROCESSABLE_ENTITY'
) => {
    return new AppError(
        message,
        HTTP_STATUS.UNPROCESSABLE_ENTITY,
        code
    );
};


// 429 - Too Many Requests
export const tooManyRequests = (
    message = 'Too many requests. Please try again later.',
    code = 'TOO_MANY_REQUESTS'
) => {
    return new AppError(
        message,
        HTTP_STATUS.TOO_MANY_REQUESTS,
        code
    );
};


// 500 - Internal Server Error
export const internalServerError = (
    message = 'An unexpected server error occurred.',
    code = 'INTERNAL_SERVER_ERROR'
) => {
    return new AppError(
        message,
        HTTP_STATUS.INTERNAL_SERVER_ERROR,
        code
    );
};


// 503 - Service Unavailable
export const serviceUnavailable = (
    message = 'Service is temporarily unavailable.',
    code = 'SERVICE_UNAVAILABLE'
) => {
    return new AppError(
        message,
        HTTP_STATUS.SERVICE_UNAVAILABLE,
        code
    );
};
