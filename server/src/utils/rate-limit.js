import { createHash } from 'node:crypto';

import dbPool from '../config/database.js';
import AppError from './app-error.js';
import { HTTP_STATUS } from './constants.js';

const CLEANUP_INTERVAL_MS = 15 * 60 * 1000;
let lastCleanup = 0;

// A fixed window that starts at the first attempt. Checking and counting are
// one statement, so parallel requests cannot slip past the limit.
const COUNT_ATTEMPT_QUERY = `
    INSERT INTO rate_limits AS current (key_hash, attempts, resets_at)
    VALUES ($1, 1, CURRENT_TIMESTAMP + make_interval(mins => $2))
    ON CONFLICT (key_hash) DO UPDATE
    SET attempts = CASE
            WHEN current.resets_at <= CURRENT_TIMESTAMP THEN 1
            ELSE current.attempts + 1
        END,
        resets_at = CASE
            WHEN current.resets_at <= CURRENT_TIMESTAMP THEN EXCLUDED.resets_at
            ELSE current.resets_at
        END
    RETURNING
        attempts,
        CEIL(EXTRACT(EPOCH FROM resets_at - CURRENT_TIMESTAMP))::int AS retry_after
`;

export const rateLimitKey = (...parts) =>
    createHash('sha256').update(JSON.stringify(parts)).digest('hex');

const removeExpired = async () => {
    if (Date.now() - lastCleanup < CLEANUP_INTERVAL_MS) return;

    lastCleanup = Date.now();
    await dbPool.query('DELETE FROM rate_limits WHERE resets_at <= CURRENT_TIMESTAMP');
};

/**
 * Counts one attempt against each rule ({ key, limit, minutes }) in order and
 * throws 429 at the first rule that is over its limit.
 */
export const countAttempt = async (res, rules) => {
    await removeExpired();

    for (const { key, limit, minutes } of rules) {
        const { rows } = await dbPool.query(COUNT_ATTEMPT_QUERY, [key, minutes]);
        const { attempts, retry_after: retryAfter } = rows[0];

        if (attempts > limit) {
            const wait = Math.max(1, Math.ceil(retryAfter / 60));

            res.set('Retry-After', String(Math.max(1, retryAfter)));
            throw new AppError(
                `Too many attempts. Try again in ${wait} ${wait === 1 ? 'minute' : 'minutes'}.`,
                HTTP_STATUS.TOO_MANY_REQUESTS,
                'TOO_MANY_ATTEMPTS'
            );
        }
    }
};

// Takes back one attempt that turned out not to be a failure.
export const refundAttempt = (keys) => dbPool.query(
    'UPDATE rate_limits SET attempts = attempts - 1 WHERE key_hash = ANY($1::text[]) AND attempts > 0',
    [keys]
);

export const clearAttempts = (keys) => dbPool.query(
    'DELETE FROM rate_limits WHERE key_hash = ANY($1::text[])',
    [keys]
);
