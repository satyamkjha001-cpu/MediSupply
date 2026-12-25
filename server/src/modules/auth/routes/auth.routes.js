import express from 'express';

import asyncHandler from '../../../utils/async-handler.js';

import {
    validateRegister,
    validateLogin,
    validateEmailRequest,
    validatePasswordReset,
    validateVerifyEmail
} from '../validators/auth.validator.js';

import {
    registerUser,
    loginUser,
    getCurrentUser,
    logoutUser,
    requestEmailVerification,
    requestPasswordReset,
    resetPassword,
    verifyEmail
} from '../controllers/auth.controller.js';

import {
    limitLinkRequest,
    limitLogin,
    limitRegistration
} from '../middleware/auth-rate-limit.middleware.js';

import authenticateUser from '../../../middleware/auth.middleware.js';

const authRouter = express.Router();

// POST /api/auth/register
authRouter.post(
    '/register',
    limitRegistration,
    validateRegister,
    asyncHandler(registerUser)
);

// POST /api/auth/login
authRouter.post(
    '/login',
    validateLogin,
    limitLogin,
    asyncHandler(loginUser)
);

// POST /api/auth/logout
authRouter.post('/logout', logoutUser);

// POST /api/auth/verification-email
authRouter.post(
    '/verification-email',
    validateEmailRequest,
    limitLinkRequest('email_verification'),
    asyncHandler(requestEmailVerification)
);

// POST /api/auth/verify-email
authRouter.post(
    '/verify-email',
    validateVerifyEmail,
    asyncHandler(verifyEmail)
);

// POST /api/auth/forgot-password
authRouter.post(
    '/forgot-password',
    validateEmailRequest,
    limitLinkRequest('password_reset'),
    asyncHandler(requestPasswordReset)
);

// POST /api/auth/reset-password
authRouter.post(
    '/reset-password',
    validatePasswordReset,
    asyncHandler(resetPassword)
);

// GET /api/auth/me
authRouter.get(
    '/me',
    authenticateUser,
    asyncHandler(getCurrentUser)
);

export default authRouter;