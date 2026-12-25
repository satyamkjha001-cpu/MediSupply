
import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({
    path: path.resolve(__dirname, '../../.env'),
});

const PLACEHOLDER_JWT_SECRETS = [
    'replace_with_a_long_random_secret', // server/.env.example
    'zQxvmJeBK1mA2ODS/veqJKpBToZEzgTrebMNCH4/7/dG81WAYuVyxJeGzDPYiT',
    'eyJhbGciOiJIUzIiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiYWRtaW4iOnRydWUsImlhdCI6MTUxNjIzOTAyMn0.KMUFsIDTnFmyG3nMiGM6H9FNFUROf3wh7SmqJp-QV30',
];

const MIN_JWT_SECRET_BYTES = 32;

const env = {
    PORT: Number(process.env.PORT) || 5000,
    NODE_ENV: process.env.NODE_ENV || 'development',
    DATABASE_URL: process.env.DATABASE_URL,
    FRONTEND_ORIGIN: process.env.FRONTEND_ORIGIN || 'http://localhost:3000',
    TRUSTED_PROXIES: process.env.TRUSTED_PROXIES?.trim() || null,
    DOCUMENT_STORAGE_PATH: process.env.DOCUMENT_STORAGE_PATH?.trim() || null,

    // JWT configuration
    JWT_SECRET: process.env.JWT_SECRET,
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '15m',
    JWT_ISSUER: process.env.JWT_ISSUER || 'medisupply-api',
    JWT_AUDIENCE: process.env.JWT_AUDIENCE || 'medisupply-client',
};

if (typeof env.DATABASE_URL !== 'string' || env.DATABASE_URL.trim() === '') {
    throw new Error('DATABASE_URL is required.');
}

// Validate JWT secret
if (typeof env.JWT_SECRET !== 'string' || env.JWT_SECRET.trim() === '') {
    throw new Error('JWT_SECRET is required.');
}

if (PLACEHOLDER_JWT_SECRETS.includes(env.JWT_SECRET.trim())) {
    throw new Error('Replace the example JWT_SECRET with a secure random secret.');
}

if (Buffer.byteLength(env.JWT_SECRET, 'utf8') < MIN_JWT_SECRET_BYTES) {
    throw new Error(`JWT_SECRET must contain at least ${MIN_JWT_SECRET_BYTES} bytes.`);
}

// Behind an unlisted proxy every visitor would share the proxy's address, and
// one attacker could use up the sign-in limit for the whole site.
if (env.NODE_ENV === 'production' && !env.TRUSTED_PROXIES) {
    throw new Error(
        'TRUSTED_PROXIES is required in production: list the proxy addresses, or use "none".'
    );
}

env.TRUSTED_PROXIES ??= 'loopback';

// Validate token expiration
if (!/^\d+[smhd]$/.test(env.JWT_EXPIRES_IN)) {
    throw new Error('JWT_EXPIRES_IN must use a duration such as 15m, 1h, or 1d.');
}

if (env.JWT_EXPIRES_IN !== '15m') {
    throw new Error('JWT_EXPIRES_IN must be 15m to match the access-cookie lifetime.');
}

try {
    const configuredOrigin = new URL(env.FRONTEND_ORIGIN);

    if (configuredOrigin.origin !== env.FRONTEND_ORIGIN) {
        throw new Error('FRONTEND_ORIGIN must be an origin without a path.');
    }

    if (env.NODE_ENV === 'production' && configuredOrigin.protocol !== 'https:') {
        throw new Error('FRONTEND_ORIGIN must use HTTPS in production.');
    }
} catch (error) {
    if (error instanceof TypeError) {
        throw new Error('FRONTEND_ORIGIN must be a valid absolute URL.');
    }

    throw error;
}

export default Object.freeze(env);
