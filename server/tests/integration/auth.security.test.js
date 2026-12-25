import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { SignJWT } from 'jose';

import app from '../../src/app.js';
import dbPool from '../../src/config/database.js';
import env from '../../src/config/env.js';
import { ACCESS_COOKIE_NAME } from '../../src/config/cookies.js';

const signExpiredAccessToken = async () => {
    const secretKey = new TextEncoder().encode(env.JWT_SECRET);

    return new SignJWT({})
        .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
        .setSubject('1')
        .setIssuer(env.JWT_ISSUER)
        .setAudience(env.JWT_AUDIENCE)
        .setIssuedAt()
        .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
        .sign(secretKey);
};

const startServer = () => new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
        resolve({
            server,
            baseUrl: `http://127.0.0.1:${server.address().port}`
        });
    });
});

const closeServer = (server) => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
});

test('authentication security integration responses', async (t) => {
    const { server, baseUrl } = await startServer();
    const fixtureEmails = [];

    t.after(async () => {
        await closeServer(server);
        if (fixtureEmails.length > 0) {
            await dbPool.query(
                'DELETE FROM users WHERE email = ANY($1::text[])',
                [fixtureEmails]
            );
        }
        await dbPool.end();
    });

    await t.test('missing credentials return 401', async () => {
        const response = await fetch(`${baseUrl}/api/auth/me`, {
            headers: { Origin: 'http://localhost:3000' }
        });

        assert.equal(response.status, 401);
        const body = await response.json();
        assert.equal(body.errorCode, 'UNAUTHORIZED');
    });

    await t.test('invalid cookie does not fall back to Bearer authentication', async () => {
        const response = await fetch(`${baseUrl}/api/auth/me`, {
            headers: {
                Origin: 'http://localhost:3000',
                Cookie: 'ms_access=invalid-token',
                Authorization: 'Bearer ignored-because-cookie-invalid'
            }
        });

        assert.equal(response.status, 401);
    });

    await t.test('invalid credentials return 401', async () => {
        const response = await fetch(`${baseUrl}/api/auth/login`, {
            method: 'POST',
            headers: {
                Origin: 'http://localhost:3000',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                email: `unknown-${randomUUID()}@example.test`,
                password: '123456789012'
            })
        });

        assert.equal(response.status, 401);
        const body = await response.json();
        assert.equal(body.errorCode, 'INVALID_CREDENTIALS');
        assert.equal(body.password_hash, undefined);
        assert.equal(body.accessToken, undefined);
    });

    await t.test('untrusted origin is rejected', async () => {
        const response = await fetch(`${baseUrl}/api/auth/me`, {
            headers: { Origin: 'http://evil.example' }
        });

        assert.equal(response.status, 403);
        assert.equal(response.headers.get('access-control-allow-origin'), null);
        const body = await response.json();
        assert.equal(body.errorCode, 'UNTRUSTED_ORIGIN');
    });

    await t.test('trusted preflight advertises credentials and CSRF header', async () => {
        const response = await fetch(`${baseUrl}/api/users/1`, {
            method: 'OPTIONS',
            headers: {
                Origin: 'http://localhost:3000',
                'Access-Control-Request-Method': 'PATCH',
                'Access-Control-Request-Headers': 'content-type,x-csrf-token'
            }
        });

        assert.equal(response.status, 204);
        assert.equal(
            response.headers.get('access-control-allow-origin'),
            'http://localhost:3000'
        );
        assert.equal(
            response.headers.get('access-control-allow-credentials'),
            'true'
        );
    });

    await t.test('mismatched CSRF pair is rejected', async () => {
        const response = await fetch(`${baseUrl}/api/users/1`, {
            method: 'PATCH',
            headers: {
                Origin: 'http://localhost:3000',
                Cookie: 'ms_access=fake; ms_csrf=abc',
                'X-CSRF-Token': 'wrong',
                'Content-Type': 'application/json'
            },
            body: '{}'
        });

        assert.equal(response.status, 403);
        const body = await response.json();
        assert.equal(body.errorCode, 'INVALID_CSRF_TOKEN');
    });

    await t.test('matching CSRF pair reaches authentication validation', async () => {
        const response = await fetch(`${baseUrl}/api/users/1`, {
            method: 'PATCH',
            headers: {
                Origin: 'http://localhost:3000',
                Cookie: 'ms_access=fake; ms_csrf=abc',
                'X-CSRF-Token': 'abc',
                'Content-Type': 'application/json'
            },
            body: '{}'
        });

        assert.equal(response.status, 401);
    });

    await t.test('logout clears access and CSRF cookies', async () => {
        const response = await fetch(`${baseUrl}/api/auth/logout`, {
            method: 'POST',
            headers: { Origin: 'http://localhost:3000' }
        });

        assert.equal(response.status, 200);
        const setCookie = response.headers.get('set-cookie') ?? '';
        assert.match(setCookie, /ms_access=;/);
        assert.match(setCookie, /ms_csrf=;/);
        assert.match(setCookie, /Path=\//);
    });

    await t.test('expired JWT is rejected', async () => {
        const expiredToken = await signExpiredAccessToken();
        const response = await fetch(`${baseUrl}/api/auth/me`, {
            headers: {
                Origin: 'http://localhost:3000',
                Cookie: `${ACCESS_COOKIE_NAME}=${expiredToken}`
            }
        });

        assert.equal(response.status, 401);
        assert.equal((await response.json()).errorCode, 'UNAUTHORIZED');
    });

    await t.test('successful registration, duplicate registration, and login', async () => {
        const suffix = randomUUID();
        const email = `auth-${suffix}@example.test`;
        fixtureEmails.push(email);
        const registrationPayload = {
            first_name: 'Auth',
            last_name: 'Test',
            email,
            password: 'a-long-test-password',
        };

        const registration = await fetch(`${baseUrl}/api/auth/register`, {
            method: 'POST',
            headers: {
                Origin: 'http://localhost:3000',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(registrationPayload)
        });
        assert.equal(registration.status, 201);

        await dbPool.query(
            `UPDATE users
             SET email_verified_at = CURRENT_TIMESTAMP,
                 is_active = true
             WHERE email = $1`,
            [email]
        );

        const duplicate = await fetch(`${baseUrl}/api/auth/register`, {
            method: 'POST',
            headers: {
                Origin: 'http://localhost:3000',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(registrationPayload)
        });
        assert.equal(duplicate.status, 409);
        assert.equal((await duplicate.json()).errorCode, 'EMAIL_ALREADY_EXISTS');

        const login = await fetch(`${baseUrl}/api/auth/login`, {
            method: 'POST',
            headers: {
                Origin: 'http://localhost:3000',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                email,
                password: registrationPayload.password
            })
        });
        assert.equal(login.status, 200);
        const setCookie = login.headers.get('set-cookie') ?? '';
        assert.match(setCookie, new RegExp(`${ACCESS_COOKIE_NAME}=`));
        assert.match(setCookie, /ms_csrf=/);
    });

    await t.test('registration validation uses centralized structure', async () => {
        const response = await fetch(`${baseUrl}/api/auth/register`, {
            method: 'POST',
            headers: {
                Origin: 'http://localhost:3000',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ email: 'bad' })
        });

        assert.equal(response.status, 400);
        const body = await response.json();
        assert.equal(body.success, false);
        assert.equal(body.errorCode, 'VALIDATION_ERROR');
    });
});
