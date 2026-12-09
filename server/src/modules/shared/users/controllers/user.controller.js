
import {
    getUsersService,
    getUserByIdService,
    updateUserService,
    updateUserPlatformRoleService,
    deactivateUserService,
    getUsersCountService
} from '../services/user.service.js';

// GET /api/users
export const getUsers = async (req, res) => {
    const {
        page,
        limit,
        q,
        is_active,
        sortBy,
        order
    } = req.validatedQuery ?? {};

    const result = await getUsersService({
        page,
        limit,
        search: q,
        is_active,
        sortBy,
        order
    });

    return res.status(200).json({
        success: true,
        ...result
    });
};

// GET /api/users/count
export const getUsersCount = async (req, res) => {
    const { is_active } = req.validatedQuery ?? {};

    const total = await getUsersCountService({ is_active });

    return res.status(200).json({
        success: true,
        total
    });
};

// GET /api/users/:id
export const getUserById = async (req, res) => {
    const user = await getUserByIdService(req.params.id);

    return res.status(200).json({
        success: true,
        data: user
    });
};

// PATCH /api/users/:id
export const updateUser = async (req, res) => {
    const user = await updateUserService(
        req.params.id,
        req.body
    );

    return res.status(200).json({
        success: true,
        message: 'User updated successfully',
        data: user
    });
};

export const updateUserPlatformRole = async (req, res) => {
    const user = await updateUserPlatformRoleService(
        req.params.id,
        req.body.platform_role
    );

    return res.status(200).json({
        success: true,
        message: 'User platform role updated successfully',
        data: user
    });
};

// PATCH /api/users/:id/deactivate
export const deactivateUser = async (req, res) => {
    const user = await deactivateUserService(req.params.id);

    return res.status(200).json({
        success: true,
        message: 'User deactivated successfully',
        data: user
    });
};
