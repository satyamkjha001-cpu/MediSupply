import test from 'node:test';
import assert from 'node:assert/strict';

import errorMiddleware from '../../src/middleware/error.middleware.js';
import AppError from '../../src/utils/app-error.js';
import { HTTP_STATUS } from '../../src/utils/constants.js';

test('production error responses omit stack traces', () => {
    const previousNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    const response = {
        statusCode: null,
        body: null,
        status(statusCode) {
            this.statusCode = statusCode;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        }
    };

    errorMiddleware(
        new AppError('Safe message', HTTP_STATUS.BAD_REQUEST, 'SAFE_ERROR'),
        {},
        response,
        () => {}
    );

    assert.equal(response.statusCode, 400);
    assert.equal(response.body.stack, undefined);
    assert.equal(response.body.errorCode, 'SAFE_ERROR');

    process.env.NODE_ENV = previousNodeEnv;
});
