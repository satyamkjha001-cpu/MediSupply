
import argon2 from 'argon2';

const ARGON2_OPTIONS = {
    type: argon2.argon2id,
    memoryCost: 19456, // 19 MiB
    timeCost: 2,
    parallelism: 1
};

// Valid Argon2id hash used only to keep unknown-account login cost comparable
// to a valid-account password verification.
const UNKNOWN_ACCOUNT_DUMMY_HASH =
    '$argon2id$v=19$m=19456,t=2,p=1$26ytyAzt0yp/gA/8EPMAeQ$nuXnpe0QdjzbCP84xb6QZwiVUgcKIfbAuWEGqK2myrA';

export const hashPassword = async (password) => {
    if (typeof password !== 'string' || password.length === 0) {
        throw new TypeError('Password must be a non-empty string.');
    }

    return await argon2.hash(password, ARGON2_OPTIONS);
};

export const verifyPassword = async (password, passwordHash) => {
    if (
        typeof password !== 'string' ||
        typeof passwordHash !== 'string'
    ) {
        throw new TypeError('Password and password hash must be strings.');
    }

    if (password.length === 0 || passwordHash.length === 0) {
        throw new TypeError('Password and password hash cannot be empty.');
    }

    return await argon2.verify(passwordHash, password);
};

export const verifyPasswordForUnknownAccount = async (password) => {
    if (typeof password !== 'string' || password.length === 0) {
        throw new TypeError('Password must be a non-empty string.');
    }

    await argon2.verify(UNKNOWN_ACCOUNT_DUMMY_HASH, password);
};
