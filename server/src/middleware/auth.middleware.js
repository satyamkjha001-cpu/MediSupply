
import AppError from '../utils/app-error.js';
import { HTTP_STATUS } from '../utils/constants.js';

import { verifyAccessToken } from '../utils/jwt.js';
import { getAuthenticatedUserService } from '../modules/auth/services/auth.service.js';
import { ACCESS_COOKIE_NAME } from '../config/cookies.js';

const unauthorized = () => new AppError(
    'Authentication required. Please log in again.',
    HTTP_STATUS.UNAUTHORIZED,
    'UNAUTHORIZED'
);

const authenticateUser = async (req, res, next) => {
    const cookieToken = req.cookies?.[ACCESS_COOKIE_NAME];

    // Authentication intentionally remains cookie-only. A Bearer fallback
    // could let invalid or stale cookies authenticate outside browser CSRF controls.
    const token = cookieToken;

    if (!token) {
        throw unauthorized();
    }

    let payload;

    try {
        payload = await verifyAccessToken(token);
    } catch {
        throw unauthorized();
    }

    const user = await getAuthenticatedUserService(
        payload.userId,
        payload.iat
    );

    req.user = user;
    req.auth = {
        userId: payload.userId
    };

    next();
};

export default authenticateUser;
export { authenticateUser };
