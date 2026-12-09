import test from 'node:test';
import assert from 'node:assert/strict';

import app from '../../src/app.js';
import dbPool from '../../src/config/database.js';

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

    t.after(async () => {
        await closeServer(server);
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
                email: 'unknown-user@example.test',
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
