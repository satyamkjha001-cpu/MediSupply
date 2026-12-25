// Route guards. There are three separate checks:
//   platform role    what kind of account this is: buyer, supplier or admin
//   membership role  owner, admin or member inside one organization
//   verification     whether an organization is approved as buyer or supplier

import dbPool from '../config/database.js';
import AppError from '../utils/app-error.js';
import { HTTP_STATUS } from '../utils/constants.js';

const MAX_BIGINT = 9223372036854775807n;

const VALID_PLATFORM_ROLES = ['buyer', 'supplier', 'admin'];
const VALID_MEMBERSHIP_ROLES = ['owner', 'admin', 'member'];

const forbidden = (message = 'You do not have permission to perform this action.') =>
    new AppError(
        message,
        HTTP_STATUS.FORBIDDEN,
        'FORBIDDEN'
    );

const notFound = () => new AppError(
    'Organization not found.',
    HTTP_STATUS.NOT_FOUND,
    'ORGANIZATION_NOT_FOUND'
);

const badRequest = (message, code) =>
    new AppError(
        message,
        HTTP_STATUS.BAD_REQUEST,
        code
    );

const validateOrganizationId = (value) => {
    if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) {
        value = String(value);
    }

    if (
        typeof value !== 'string' ||
        !/^[1-9]\d*$/.test(value)
    ) {
        throw badRequest(
            'A valid organization ID is required.',
            'INVALID_ORGANIZATION_ID'
        );
    }

    if (BigInt(value) > MAX_BIGINT) {
        throw badRequest(
            'Organization ID exceeds the supported range.',
            'INVALID_ORGANIZATION_ID'
        );
    }

    return value;
};

// Checks the account type. This alone never grants access to an organization.
export const requirePlatformRole = (...allowedRoles) => {
    if (
        allowedRoles.length === 0 ||
        allowedRoles.some((role) => !VALID_PLATFORM_ROLES.includes(role))
    ) {
        throw new Error('requirePlatformRole requires valid platform roles.');
    }

    return (req, res, next) => {
        if (!req.user) {
            return next(new AppError(
                'Authentication required.',
                HTTP_STATUS.UNAUTHORIZED,
                'UNAUTHORIZED'
            ));
        }

        if (!allowedRoles.includes(req.user.platform_role)) {
            return next(forbidden());
        }

        return next();
    };
};

// Ensure users can only access their own user record.
export const requireSelf = (req, res, next) => {
    if (
        !req.user ||
        String(req.user.id) !== String(req.params.id)
    ) {
        return next(
            forbidden('You can only access your own user account.')
        );
    }

    return next();
};

const getOrganizationId = (req, {
    paramName = 'organizationId',
    source = 'params',
    field = paramName,
    optional = false
} = {}) => {
    const value = req[source]?.[field];
    if (value === undefined && optional) return null;
    return validateOrganizationId(value);
};

// Options: paramName, source and field say where the organization ID is in the
// request; allowedRoles limits the membership role; allowAdmin lets platform
// admins through; conceal: false answers 403 instead of 404.
const checkOrganizationMembership = async (req, options = {}) => {
    if (!req.user) {
        throw new AppError(
            'Authentication required.',
            HTTP_STATUS.UNAUTHORIZED,
            'UNAUTHORIZED'
        );
    }

    const organizationId = getOrganizationId(req, options);
    if (organizationId === null) return null;
    if (options.allowAdmin && req.user.platform_role === 'admin') return null;

    const result = await dbPool.query(
        `
            SELECT
                id,
                organization_id,
                user_id,
                membership_role,
                status,
                joined_at
            FROM organization_members
            WHERE organization_id = $1
              AND user_id = $2
              AND status = 'active'
            LIMIT 1
        `,
        [
            organizationId,
            req.user.id
        ]
    );

    const membership = result.rows[0];

    if (!membership) {
        // Hide private organization existence from non-members by default.
        throw (options.conceal !== false ? notFound() : forbidden(
            'You are not an active member of this organization.'
        ));
    }

    if (
        options.allowedRoles?.length > 0 &&
        !options.allowedRoles.includes(membership.membership_role)
    ) {
        throw forbidden(
            'Your organization role does not permit this action.'
        );
    }

    req.organizationMembership = membership;
    return membership;
};

// Organization IDs are selectors only; authorization always comes from this
// active-membership lookup for the authenticated user.
export const requireOrganizationMembership = (options = {}) =>
    (req, res, next) => {
        checkOrganizationMembership(req, options)
            .then(() => next())
            .catch(next);
    };

// Require one of the specified organization roles.
export const requireOrganizationRole = (...allowedRoles) => {

    if (
        allowedRoles.length === 0 ||
        allowedRoles.some(
            role => !VALID_MEMBERSHIP_ROLES.includes(role)
        )
    ) {
        throw new Error(
            'requireOrganizationRole requires valid membership roles.'
        );
    }

    return requireOrganizationMembership({
        paramName: 'organizationId',
        allowedRoles
    });
};

// Requires an approved buyer or supplier organization. It does not require
// membership: buyers use it to read supplier profiles.
// allowPendingForMembers lets members see their own while it awaits review.
export const requireVerifiedOrganization = (
    roleType,
    { paramName = 'id', allowPendingForMembers = false } = {}
) => {
    if (!['buyer', 'supplier'].includes(roleType)) {
        throw new Error('requireVerifiedOrganization requires buyer or supplier.');
    }

    return async (req, res, next) => {
        try {
            if (!req.user) {
                throw new AppError(
                    'Authentication required.',
                    HTTP_STATUS.UNAUTHORIZED,
                    'UNAUTHORIZED'
                );
            }

            const organizationId = getOrganizationId(req, { paramName });
            if (req.user.platform_role === 'admin') {
                req.organizationMembership = { platform_role: 'admin' };
                return next();
            }

            const result = await dbPool.query(
                `SELECT ov.status,
                        om.id AS membership_id,
                        om.membership_role,
                        om.status AS membership_status
                 FROM organization_verifications ov
                 LEFT JOIN organization_members om
                   ON om.organization_id = ov.organization_id
                  AND om.user_id = $2
                  AND om.status = 'active'
                 WHERE ov.organization_id = $1
                   AND ov.role_type = $3
                 LIMIT 1`,
                [organizationId, req.user.id, roleType]
            );
            const verification = result.rows[0];

            if (!verification) throw notFound();

            const canViewPending =
                allowPendingForMembers &&
                verification.membership_id !== null;
            if (verification.status !== 'approved' && !canViewPending) {
                throw forbidden(
                    `An approved ${roleType} organization is required.`
                );
            }

            if (verification.membership_id !== null) {
                req.organizationMembership = {
                    id: verification.membership_id,
                    membership_role: verification.membership_role,
                    status: verification.membership_status
                };
            }

            return next();
        } catch (error) {
            return next(error);
        }
    };
};