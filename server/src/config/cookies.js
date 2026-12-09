import env from "./env.js";
const isProduction = env.NODE_ENV === 'production';

// Access token life time 

const ACCESS_TOKEN_MAX_AGE = 15 * 60 * 1000;

// Use the __Host- prefix in production.
// Browsers require Secure, Path=/ and no Domain for this prefix.

export const ACCESS_COOKIE_NAME = isProduction
    ? '__Host-ms_access'
    : 'ms_access';

export const accessCookieOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: ACCESS_TOKEN_MAX_AGE
};

export const clearAccessCookieOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/'
};

export const CSRF_COOKIE_NAME = isProduction
    ? '__Host-ms_csrf'
    : 'ms_csrf';

export const csrfCookieOptions = {
    httpOnly: false,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: 15 * 60 * 1000
};

export const clearCsrfCookieOptions = {
    httpOnly: false,
    secure: isProduction,
    sameSite: 'lax',
    path: '/'
};