import { createHash, randomBytes } from 'node:crypto';

import dbPool from '../../../config/database.js';
import env from '../../../config/env.js';
import AppError from '../../../utils/app-error.js';
import { HTTP_STATUS } from '../../../utils/constants.js';
import { requireMailer, sendEmail } from '../../../utils/mailer.js';
import { hashPassword } from '../../../utils/password.js';
import {
    consumeUserTokenQuery,
    deleteUserTokensQuery,
    findUserByEmailQuery,
    issueUserTokenQuery,
    markEmailVerifiedQuery,
    resetPasswordQuery
} from '../queries/auth.queries.js';

const EMAILS = {
    email_verification: {
        minutes: 24 * 60,
        path: '/verify-email',
        subject: 'Verify your MediSupply email address',
        text: (link) =>
            `Open this link to verify your email address:\n${link}\n\n` +
            'It works once and expires in 24 hours. If you did not create a ' +
            'MediSupply account, ignore this email and do not open the link.'
    },
    password_reset: {
        minutes: 60,
        path: '/reset-password',
        subject: 'Reset your MediSupply password',
        text: (link) =>
            `Open this link to choose a new password:\n${link}\n\n` +
            'It works once and expires in 1 hour. If you did not ask for ' +
            'this, ignore this email. Your password has not changed.'
    }
};

const hashToken = (token) => createHash('sha256').update(token).digest('hex');

const invalidToken = () => new AppError(
    'This link is invalid or has expired. Request a new one.',
    HTTP_STATUS.BAD_REQUEST,
    'INVALID_OR_EXPIRED_TOKEN'
);

// Returns null when a link was already issued within the last minute.
export const issueUserToken = async (client, userId, purpose) => {
    const token = randomBytes(32).toString('base64url');
    const result = await client.query(issueUserTokenQuery, [
        userId,
        purpose,
        hashToken(token),
        EMAILS[purpose].minutes
    ]);

    return result.rowCount > 0 ? token : null;
};

// A delivery failure must not fail the request: the user can ask for another
// link, and an error here would reveal that the account exists.
export const sendTokenEmail = async (email, purpose, token) => {
    const { path, subject, text } = EMAILS[purpose];

    try {
        // The token sits after "#", which browsers never send to a server, so
        // it stays out of access logs and Referer headers.
        await sendEmail({
            to: email,
            subject,
            text: text(`${env.FRONTEND_ORIGIN}${path}#token=${token}`)
        });
    } catch (error) {
        console.error(`Could not send ${purpose} email:`, error.message);
    }
};

const requestLink = async (email, purpose, isEligible) => {
    requireMailer();

    const user = (await dbPool.query(findUserByEmailQuery, [email])).rows[0];
    if (!user || !user.is_active || !isEligible(user)) return;

    const token = await issueUserToken(dbPool, user.id, purpose);
    if (token) await sendTokenEmail(user.email, purpose, token);
};

export const requestEmailVerificationService = (email) =>
    requestLink(email, 'email_verification', (user) => !user.email_verified_at);

export const requestPasswordResetService = (email) =>
    requestLink(email, 'password_reset', () => true);

// The token is deleted in the same transaction as the change it authorizes,
// so two simultaneous requests cannot both use it.
const useToken = async (token, purpose, applyChange) => {
    const client = await dbPool.connect();

    try {
        await client.query('BEGIN');

        const consumed = await client.query(
            consumeUserTokenQuery,
            [hashToken(token), purpose]
        );
        if (consumed.rowCount === 0) throw invalidToken();

        const userId = consumed.rows[0].user_id;
        const changed = await applyChange(client, userId);
        if (changed.rowCount === 0) throw invalidToken();

        await client.query('COMMIT');
        return changed.rows[0];
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
};

export const verifyEmailService = (token) =>
    useToken(token, 'email_verification', (client, userId) =>
        client.query(markEmailVerifiedQuery, [userId]));

// Returns the email address of the account that was reset.
export const resetPasswordService = async ({ token, password }) => {
    const user = await useToken(token, 'password_reset', async (client, userId) => {
        // Any other outstanding link for this account stops working too.
        await client.query(deleteUserTokensQuery, [userId]);

        // Receiving the link proves control of the address, so a reset also
        // verifies it. The time comes from this process because it is compared
        // with JWT issue times, which do too.
        return client.query(resetPasswordQuery, [
            userId,
            await hashPassword(password),
            new Date()
        ]);
    });

    return user.email;
};
