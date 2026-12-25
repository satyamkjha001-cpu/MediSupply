import env from '../config/env.js';
import AppError from './app-error.js';
import { HTTP_STATUS } from './constants.js';

// No mail provider is connected yet. Outside production, emails are printed to
// the server log. Production refuses instead, because the messages contain
// links that grant account access and must never reach production logs.
const isConfigured = env.NODE_ENV !== 'production';

export const requireMailer = () => {
    if (!isConfigured) {
        throw new AppError(
            'Email delivery is not configured for this environment.',
            HTTP_STATUS.SERVICE_UNAVAILABLE,
            'EMAIL_UNAVAILABLE'
        );
    }
};

export const sendEmail = async ({ to, subject, text }) => {
    requireMailer();

    console.log(
        `\n----- Email (not sent, local log only) -----\nTo: ${to}\nSubject: ${subject}\n\n${text}\n--------------------------------------------\n`
    );
};
