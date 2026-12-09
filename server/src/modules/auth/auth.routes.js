import express from 'express';

import asyncHandler from '../../utils/async-handler.js';

import {
    validateRegister,
    validateLogin
} from './auth.validator.js';

import {
    registerUser,
    loginUser,
    getCurrentUser,
    logoutUser
} from './auth.controller.js';

import authenticateUser from '../../middleware/auth.middleware.js';

const authRouter = express.Router();

// POST /api/auth/register
authRouter.post(
    '/register',
    validateRegister,
    asyncHandler(registerUser)
);

// POST /api/auth/login
authRouter.post(
    '/login',
    validateLogin,
    asyncHandler(loginUser)
);

// POST /api/auth/logout
authRouter.post('/logout', logoutUser);

// GET /api/auth/me
authRouter.get(
    '/me',
    authenticateUser,
    asyncHandler(getCurrentUser)
);

export default authRouter;