import express from 'express';

import asyncHandler from '../../../../utils/async-handler.js';
import authenticateUser from '../../../../middleware/auth.middleware.js';

import {
    requirePlatformRole,
    requireSelf
} from '../../../../middleware/role.middleware.js';

import {
    getUserById,
    updateUser,
    updateUserPlatformRole
} from '../controllers/user.controller.js';

import {
    validateUserId,
    validateUpdateUser,
    validatePlatformRoleAssignment
} from '../validators/user.validator.js';

const router = express.Router();

// Every route requires authentication.
router.use(authenticateUser);

router.patch(
    '/:id/platform-role',
    requirePlatformRole('admin'),
    validateUserId,
    validatePlatformRoleAssignment,
    asyncHandler(updateUserPlatformRole)
);

// GET /api/users/:id
// Users can only retrieve their own profile.
router.get(
    '/:id',
    validateUserId,
    requireSelf,
    asyncHandler(getUserById)
);

// PATCH /api/users/:id
// Users can only update their own profile.
router.patch(
    '/:id',
    validateUserId,
    requireSelf,
    validateUpdateUser,
    asyncHandler(updateUser)
);

export default router;