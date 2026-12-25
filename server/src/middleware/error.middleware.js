
import AppError from '../utils/app-error.js';
import { HTTP_STATUS, MESSAGES } from '../utils/constants.js';

const errorMiddleware = (err, req, res, next) => {
    let error = err;

    // PostgreSQL duplicate key error
    if (err.code === '23505') {
        error = new AppError(
            'Duplicate record already exists',
            HTTP_STATUS.CONFLICT,
            'DUPLICATE_RECORD'
        );
    }

    // PostgreSQL foreign key error
    else if (err.code === '23503') {
        error = new AppError(
            'Related record does not exist',
            HTTP_STATUS.BAD_REQUEST,
            'FOREIGN_KEY_ERROR'
        );
    }

    else if (err.code === '22P02') {
        error = new AppError(
            'Invalid request value.',
            HTTP_STATUS.BAD_REQUEST,
            'INVALID_REQUEST_VALUE'
        );
    }

    // PostgreSQL number out of range, or a CHECK constraint violation
    else if (err.code === '22003' || err.code === '23514') {
        error = new AppError(
            'A value is outside the allowed range.',
            HTTP_STATUS.BAD_REQUEST,
            'VALUE_OUT_OF_RANGE'
        );
    }

    // Malformed or oversized JSON request bodies (express.json)
    else if (err.type === 'entity.parse.failed') {
        error = new AppError(
            'Request body is not valid JSON.',
            HTTP_STATUS.BAD_REQUEST,
            'INVALID_JSON'
        );
    }

    else if (err.type === 'entity.too.large') {
        error = new AppError(
            'Request body is too large.',
            HTTP_STATUS.PAYLOAD_TOO_LARGE,
            'REQUEST_TOO_LARGE'
        );
    }

    const isProduction = process.env.NODE_ENV === 'production';
    const statusCode =
        error.statusCode || HTTP_STATUS.INTERNAL_SERVER_ERROR;

    const response = {
        success: false,
        statusCode,
        errorCode: error.errorCode || 'INTERNAL_SERVER_ERROR',
        message: isProduction && statusCode === 500
            ? MESSAGES.INTERNAL_SERVER_ERROR
            : error.message || MESSAGES.INTERNAL_SERVER_ERROR
    };

    // Stack traces only in development
    if (!isProduction) {
        response.stack = error.stack;
    }

    return res.status(statusCode).json(response);
};

export default errorMiddleware;
