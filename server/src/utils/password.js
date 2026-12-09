
import argon2 from 'argon2';

const ARGON2_OPTIONS = {
    type: argon2.argon2id,
    memoryCost: 19456, // 19 MiB
    timeCost: 2,
    parallelism: 1
};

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
