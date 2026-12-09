
import { SignJWT, jwtVerify } from 'jose';
import env from '../config/env.js';

const secretKey = new TextEncoder().encode(env.JWT_SECRET);

const ALGORITHM = 'HS256';
const MAX_BIGINT = 9223372036854775807n;
const CHECK_INTEGER = /^[1-9]\d*$/;

// Validate PostgreSQL BIGINT user IDs without converting to Number.
const validateUserId = (userId) => {
    if (
        typeof userId !== 'string' &&
        typeof userId !== 'bigint' &&
        typeof userId !== 'number'
    ) {
        throw new TypeError('userId must be a valid PostgreSQL BIGINT ID.');
    }

    if (typeof userId === 'number' && !Number.isSafeInteger(userId)) {
        throw new TypeError('Numeric userId must be a safe integer.');
    }

    const id = String(userId);

    if (!CHECK_INTEGER.test(id)) {
        throw new TypeError('userId must be a positive integer.');
    }

    if (BigInt(id) > MAX_BIGINT) {
        throw new TypeError('userId exceeds the PostgreSQL BIGINT range.');
    }

    return id;
};

// Generate a signed JWT access token.
export const signAccessToken = async (userId) => {
    const id = validateUserId(userId);

    return new SignJWT({})
        .setProtectedHeader({
            alg: ALGORITHM,
            typ: 'JWT',
        })
        .setSubject(id)
        .setIssuer(env.JWT_ISSUER)
        .setAudience(env.JWT_AUDIENCE)
        .setIssuedAt()
        .setExpirationTime(env.JWT_EXPIRES_IN)
        .sign(secretKey);
};

// Verify a JWT access token.
export const verifyAccessToken = async (token) => {
    if (typeof token !== 'string' || token.trim() === '') {
        throw new TypeError('Token must be a non-empty string.');
    }

    const { payload, protectedHeader } = await jwtVerify(
        token,
        secretKey,
        {
            algorithms: [ALGORITHM],
            issuer: env.JWT_ISSUER,
            audience: env.JWT_AUDIENCE,
        }
    );

    if (protectedHeader.typ !== 'JWT') {
        throw new TypeError('Invalid token type.');
    }

    const userId = validateUserId(payload.sub);

    return {
        ...payload,
        userId,
    };
};
