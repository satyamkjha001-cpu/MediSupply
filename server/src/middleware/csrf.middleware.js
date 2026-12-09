import { timingSafeEqual } from 'node:crypto';

import AppError from '../utils/app-error.js';
import { HTTP_STATUS } from '../utils/constants.js';
import env from '../config/env.js';
import {
    ACCESS_COOKIE_NAME,
    CSRF_COOKIE_NAME
} from '../config/cookies.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const invalidCsrf = () => new AppError(
    'Invalid CSRF token.',
    HTTP_STATUS.FORBIDDEN,
    'INVALID_CSRF_TOKEN'
);

const invalidOrigin = () => new AppError(
    'The request origin is not trusted.',
    HTTP_STATUS.FORBIDDEN,
    'UNTRUSTED_ORIGIN'
);

const isTrustedOrigin = (origin) => {
    if (!origin) return true;

    try {
        return new URL(origin).origin === env.FRONTEND_ORIGIN;
    } catch {
        return false;
    }
};

const tokensMatch = (cookieToken, headerToken) => {
    if (
        typeof cookieToken !== 'string' ||
        typeof headerToken !== 'string' ||
        cookieToken.length === 0 ||
        headerToken.length === 0
    ) {
        return false;
    }

    const cookieBytes = Buffer.from(cookieToken);
    const headerBytes = Buffer.from(headerToken);

    return cookieBytes.length === headerBytes.length &&
        timingSafeEqual(cookieBytes, headerBytes);
};

/**
 * Protects authenticated state-changing requests with origin validation and
 * a double-submit CSRF cookie/header pair. Public login/register/logout and
 * unauthenticated requests remain outside this middleware.
 */
const csrfProtection = (req, res, next) => {
    if (SAFE_METHODS.has(req.method)) {
        return next();
    }

    // Logout is public/repeatable and login/register must not require a token
    // that was not yet issued. No mutation is trusted solely by CORS.
    if (
        req.path === '/api/auth/login' ||
        req.path === '/api/auth/register' ||
        req.path === '/api/auth/logout'
    ) {
        return next();
    }

    if (!req.cookies?.[ACCESS_COOKIE_NAME]) {
        return next();
    }

    const origin = req.get('origin');
    if (!isTrustedOrigin(origin)) {
        throw invalidOrigin();
    }

    const csrfCookie = req.cookies?.[CSRF_COOKIE_NAME];
    const csrfHeader = req.get('x-csrf-token');

    if (!tokensMatch(csrfCookie, csrfHeader)) {
        throw invalidCsrf();
    }

    return next();
};

export default csrfProtection;
