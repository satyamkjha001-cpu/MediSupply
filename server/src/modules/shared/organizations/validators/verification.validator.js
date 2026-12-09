import AppError from '../../../../utils/app-error.js';
import { HTTP_STATUS } from '../../../../utils/constants.js';

const MAX_BIGINT = 9223372036854775807n;
const ID_REGEX = /^[1-9]\d*$/;
const ROLE_TYPES = new Set(['buyer', 'supplier']);
const DECISIONS = new Set(['approved', 'rejected']);

const badRequest = (res, errorCode, message) =>
    res.status(HTTP_STATUS.BAD_REQUEST).json({
        success: false,
        statusCode: HTTP_STATUS.BAD_REQUEST,
        errorCode,
        message
    });

function isValidId(value) {
    return typeof value === 'string'
        && ID_REGEX.test(value)
        && BigInt(value) <= MAX_BIGINT;
}

export function validateVerificationRole(req, res, next) {
    if (!ROLE_TYPES.has(req.params.roleType)) {
        return badRequest(
            res,
            'INVALID_VERIFICATION_ROLE',
            'Verification role must be buyer or supplier.'
        );
    }

    return next();
}

export function validateVerificationDocumentId(req, res, next) {
    if (!isValidId(req.params.documentId)) {
        return badRequest(
            res,
            'INVALID_DOCUMENT_ID',
            'Document ID must be a positive BIGINT.'
        );
    }

    return next();
}

export function requireMatchingVerificationRole(req, res, next) {
    if (req.user?.platform_role !== req.params.roleType) {
        return next(new AppError(
            'Your platform role does not permit this verification action.',
            HTTP_STATUS.FORBIDDEN,
            'FORBIDDEN'
        ));
    }

    return next();
}

export function validateVerificationDecision(req, res, next) {
    const body = req.body ?? {};
    const allowedKeys = ['decision', 'reason'];
    if (
        Object.keys(body).some((key) => !allowedKeys.includes(key)) ||
        !DECISIONS.has(body.decision)
    ) {
        return badRequest(
            res,
            'INVALID_VERIFICATION_DECISION',
            'decision must be approved or rejected.'
        );
    }

    if (body.decision === 'rejected') {
        if (
            typeof body.reason !== 'string' ||
            body.reason.trim().length < 10 ||
            body.reason.trim().length > 1000
        ) {
            return badRequest(
                res,
                'INVALID_REJECTION_REASON',
                'A rejection reason between 10 and 1000 characters is required.'
            );
        }
        req.body = { decision: body.decision, reason: body.reason.trim() };
    } else {
        if (Object.hasOwn(body, 'reason')) {
            return badRequest(
                res,
                'INVALID_VERIFICATION_DECISION',
                'reason is only accepted when rejecting an application.'
            );
        }
        req.body = { decision: body.decision };
    }

    return next();
}
