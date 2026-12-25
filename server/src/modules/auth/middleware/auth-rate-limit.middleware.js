import { getClientIp } from '../../../utils/client-ip.js';
import {
    clearAttempts,
    countAttempt,
    rateLimitKey,
    refundAttempt
} from '../../../utils/rate-limit.js';

// The strictest sign-in rule needs both the address and the account to match,
// so a stranger guessing passwords does not quickly lock out the real owner.
export const AUTH_LIMITS = Object.freeze({
    loginIpAccount: { limit: 5, minutes: 15 },
    loginIp: { limit: 30, minutes: 15 },
    loginAccount: { limit: 50, minutes: 15 },
    linkIp: { limit: 20, minutes: 60 },
    linkAccount: { limit: 5, minutes: 60 },
    registerIp: { limit: 20, minutes: 60 }
});

const rule = (name, ...parts) => ({
    ...AUTH_LIMITS[name],
    key: rateLimitKey(name, ...parts)
});

// Counts the attempt before the password is checked. Only wrong credentials
// stay counted: the controller settles every other outcome.
export const limitLogin = async (req, res, next) => {
    const { email } = req.validatedBody;
    const ip = getClientIp(req);

    const pair = rule('loginIpAccount', ip, email);
    const shared = [
        ...(ip ? [rule('loginIp', ip)] : []),
        rule('loginAccount', email)
    ];

    await countAttempt(res, [pair, ...shared]);

    res.locals.settleLoginAttempt = async () => {
        await clearAttempts([pair.key]);
        // Refund rather than clear, so an attacker cannot wipe these counters
        // by signing in to an account of their own.
        await refundAttempt(shared.map(({ key }) => key));
    };

    next();
};

// Someone who has just reset a password must be able to use the new one.
export const clearLoginLimits = (req, email) => clearAttempts([
    rateLimitKey('loginIpAccount', getClientIp(req), email),
    rateLimitKey('loginAccount', email)
]);

// Applies to every submitted address, whether or not an account exists.
export const limitLinkRequest = (purpose) => async (req, res, next) => {
    const ip = getClientIp(req);

    await countAttempt(res, [
        ...(ip ? [rule('linkIp', ip)] : []),
        rule('linkAccount', purpose, req.validatedBody.email)
    ]);

    next();
};

export const limitRegistration = async (req, res, next) => {
    const ip = getClientIp(req);
    if (ip) await countAttempt(res, [rule('registerIp', ip)]);

    next();
};
