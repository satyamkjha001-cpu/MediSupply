
import AppError from "../utils/app-error.js";
import { HTTP_STATUS, MESSAGES } from "../utils/constants.js";

const errorMiddleware = (err, req, res, next) => {

    let error = err;

    // Handle PostgreSQL duplicate errors
    if (err.code === "23505") {

        error = new AppError(
            "Duplicate record already exists",
            HTTP_STATUS.CONFLICT,
            "DUPLICATE_RECORD"
        );

    }

    // Handle PostgreSQL foreign key errors
    if (err.code === "23503") {

        error = new AppError(
            "Related record does not exist",
            HTTP_STATUS.BAD_REQUEST,
            "FOREIGN_KEY_ERROR"
        );

    }

    const statusCode = error.statusCode || HTTP_STATUS.INTERNAL_SERVER_ERROR;

    const response = {
        success: false,
        statusCode,
        errorCode: error.errorCode || "INTERNAL_SERVER_ERROR",
        message: error.message || MESSAGES.INTERNAL_SERVER_ERROR
    };

    // Show stack trace only in development
    if (process.env.NODE_ENV === "development") {
        response.stack = error.stack;
    }

    res.status(statusCode).json(response);

};

export default errorMiddleware;
