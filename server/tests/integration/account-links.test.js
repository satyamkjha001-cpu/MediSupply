import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

import app from '../../src/app.js';
import dbPool from '../../src/config/database.js';

const ORIGIN = 'http://localhost:3000';
const OLD_PASSWORD = 'first-test-password';
const NEW_PASSWORD = 'second-test-password';

test('email verification and password reset', async (t) => {
    const server = await new Promise((resolve) => {
        const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}/api/auth`;
    const suffix = randomUUID();
    const emails = [];

    // Emails go to the server log in development; read them from there.
    const outbox = [];
    t.mock.method(console, 'log', (message) => {
        if (String(message).includes('----- Email')) outbox.push(message);
    });

    t.after(async () => {
        await new Promise((resolve) => server.close(resolve));
        await dbPool.query('DELETE FROM users WHERE email = ANY($1::text[])', [emails]);
        await dbPool.end();
    });

    const post = async (path, body, cookie) => {
        const response = await fetch(`${baseUrl}/${path}`, {
            method: 'POST',
            headers: {
                Origin: ORIGIN,
                'Content-Type': 'application/json',
                ...(cookie ? { Cookie: cookie } : {})
            },
            body: JSON.stringify(body)
        });
        return { status: response.status, headers: response.headers, body: await response.json() };
    };
    const register = async (name) => {
        const email = `${name}-${suffix}@example.test`;
        emails.push(email);
        const response = await post('register', {
            first_name: 'Link', last_name: 'Test', email, password: OLD_PASSWORD
        });
        assert.equal(response.status, 201);
        assert.equal(JSON.stringify(response.body).includes('token'), false);
        return email;
    };
    const lastToken = (path) => {
        const match = outbox.at(-1)?.match(new RegExp(`${ORIGIN}/${path}#token=([\\w-]{43})\\s`));
        assert.ok(match, `the last email should contain a ${path} link`);
        return match[1];
    };
    // Moves an issued link back in time to pass the one-minute limit.
    const age = (email, column, interval) => dbPool.query(
        `UPDATE user_tokens SET ${column} = CURRENT_TIMESTAMP - $2::interval
         WHERE user_id = (SELECT id FROM users WHERE email = $1)`,
        [email, interval]
    );
    const login = (email, password) => post('login', { email, password });

    await t.test('a new account verifies its email once, then signs in', async () => {
        const email = await register('verify');
        const token = lastToken('verify-email');

        const stored = await dbPool.query(
            'SELECT token_hash FROM user_tokens WHERE user_id = (SELECT id FROM users WHERE email = $1)',
            [email]
        );
        assert.equal(stored.rows.length, 1);
        assert.notEqual(stored.rows[0].token_hash, token);

        const early = await login(email, OLD_PASSWORD);
        assert.equal(early.status, 403);
        assert.equal(early.body.errorCode, 'EMAIL_NOT_VERIFIED');
        assert.equal(early.headers.get('set-cookie'), null);

        const wrongPassword = await login(email, NEW_PASSWORD);
        assert.equal(wrongPassword.status, 401);
        assert.equal(wrongPassword.body.errorCode, 'INVALID_CREDENTIALS');

        const wrongPurpose = await post('reset-password', { token, password: NEW_PASSWORD });
        assert.equal(wrongPurpose.status, 400);

        assert.equal((await post('verify-email', { token })).status, 200);
        const reused = await post('verify-email', { token });
        assert.equal(reused.status, 400);
        assert.equal(reused.body.errorCode, 'INVALID_OR_EXPIRED_TOKEN');

        assert.equal((await login(email, OLD_PASSWORD)).status, 200);
    });

    await t.test('simultaneous use of one link succeeds once', async () => {
        await register('race');
        const token = lastToken('verify-email');
        const results = await Promise.all([1, 2, 3].map(() => post('verify-email', { token })));
        assert.deepEqual(results.map(({ status }) => status).sort(), [200, 400, 400]);
    });

    await t.test('resending is limited, replaces the old link and respects expiry', async () => {
        const email = await register('resend');
        const first = lastToken('verify-email');
        const sent = outbox.length;

        assert.equal((await post('verification-email', { email })).status, 200);
        assert.equal(outbox.length, sent);

        await age(email, 'created_at', '2 minutes');
        assert.equal((await post('verification-email', { email })).status, 200);
        assert.equal(outbox.length, sent + 1);
        const second = lastToken('verify-email');
        assert.equal((await post('verify-email', { token: first })).status, 400);

        await age(email, 'expires_at', '1 second');
        assert.equal((await post('verify-email', { token: second })).status, 400);
    });

    await t.test('link requests do not reveal whether an account exists', async () => {
        const [known] = emails;
        const unknown = `nobody-${suffix}@example.test`;
        const sent = outbox.length;

        for (const path of ['verification-email', 'forgot-password']) {
            const a = await post(path, { email: known });
            const b = await post(path, { email: unknown });
            assert.equal(a.status, 200);
            assert.deepEqual(a.body, b.body);
        }
        // Only the reset for the known address; it is already verified.
        assert.equal(outbox.length, sent + 1);
    });

    await t.test('a reset changes the password and ends existing sessions', async () => {
        const [email] = emails;
        const token = lastToken('reset-password');
        const session = await login(email, OLD_PASSWORD);
        const cookie = session.headers.get('set-cookie').match(/ms_access=[^;]+/)[0];
        const me = () => fetch(`${baseUrl}/me`, { headers: { Origin: ORIGIN, Cookie: cookie } });
        assert.equal((await me()).status, 200);

        const short = await post('reset-password', { token, password: 'short' });
        assert.equal(short.status, 400);
        assert.equal(short.body.errorCode, 'VALIDATION_ERROR');

        await delay(1100); // JWT issue times are whole seconds.
        assert.equal((await post('reset-password', { token, password: NEW_PASSWORD })).status, 200);
        assert.equal((await me()).status, 401);
        assert.equal((await login(email, OLD_PASSWORD)).status, 401);
        assert.equal((await login(email, NEW_PASSWORD)).status, 200);
        assert.equal((await post('reset-password', { token, password: OLD_PASSWORD })).status, 400);
    });

    await t.test('a reset also verifies the address and cancels its other link', async () => {
        const email = await register('reset');
        const verifyToken = lastToken('verify-email');
        await post('forgot-password', { email });
        const token = lastToken('reset-password');

        assert.equal((await post('reset-password', { token, password: NEW_PASSWORD })).status, 200);
        assert.equal((await post('verify-email', { token: verifyToken })).status, 400);
        assert.equal((await login(email, NEW_PASSWORD)).status, 200);
    });

    await t.test('a disabled account gets no email and cannot use a link', async () => {
        const email = await register('disabled');
        const token = lastToken('verify-email');
        const sent = outbox.length;
        await dbPool.query('UPDATE users SET is_active = false WHERE email = $1', [email]);

        assert.equal((await post('forgot-password', { email })).status, 200);
        assert.equal(outbox.length, sent);
        assert.equal((await post('verify-email', { token })).status, 400);
        assert.equal((await login(email, OLD_PASSWORD)).status, 401);
    });

    await t.test('malformed bodies are rejected', async () => {
        assert.equal((await post('verify-email', { token: 'x' })).body.errorCode, 'INVALID_OR_EXPIRED_TOKEN');
        assert.equal((await post('verify-email', {})).body.errorCode, 'VALIDATION_ERROR');
        assert.equal((await post('forgot-password', { email: 'bad' })).body.errorCode, 'VALIDATION_ERROR');
        assert.equal((await post('forgot-password', { email: 'a@b.co', extra: 1 })).body.errorCode, 'VALIDATION_ERROR');
    });
});
