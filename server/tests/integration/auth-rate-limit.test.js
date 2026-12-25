import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';

import app from '../../src/app.js';
import dbPool from '../../src/config/database.js';
import { AUTH_LIMITS } from '../../src/modules/auth/middleware/auth-rate-limit.middleware.js';
import { hashPassword } from '../../src/utils/password.js';
import { rateLimitKey } from '../../src/utils/rate-limit.js';

const PASSWORD = 'the-correct-password';
const WRONG = 'some-wrong-password';

// Every run uses its own addresses, so earlier runs never affect the counts.
const newIp = () => `10.${[...randomBytes(3)].join('.')}`;

test('sign-in and link request limits', async (t) => {
    const server = await new Promise((resolve) => {
        const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
    });
    const baseUrl = `http://127.0.0.1:${server.address().port}/api/auth`;
    const suffix = randomUUID();
    const emails = [];
    const outbox = [];
    t.mock.method(console, 'log', (message) => {
        if (String(message).includes('----- Email')) outbox.push(message);
    });

    t.after(async () => {
        await new Promise((resolve) => server.close(resolve));
        await dbPool.query('DELETE FROM users WHERE email = ANY($1::text[])', [emails]);
        await dbPool.end();
    });

    // The test client connects from loopback, a trusted proxy by default.
    const post = async (path, body, forwardedFor) => {
        const response = await fetch(`${baseUrl}/${path}`, {
            method: 'POST',
            headers: {
                Origin: 'http://localhost:3000',
                'Content-Type': 'application/json',
                ...(forwardedFor ? { 'X-Forwarded-For': forwardedFor } : {})
            },
            body: JSON.stringify(body)
        });
        return { status: response.status, headers: response.headers, body: await response.json() };
    };
    const login = (email, password, ip) => post('login', { email, password }, ip);
    const address = (name) => `${name}-${suffix}@example.test`;
    const createUser = async (name, verified = true) => {
        const email = address(name);
        emails.push(email);
        await dbPool.query(
            `INSERT INTO users (first_name, last_name, email, password_hash, email_verified_at)
             VALUES ('Rate', 'Test', $1, $2, $3)`,
            [email, await hashPassword(PASSWORD), verified ? new Date() : null]
        );
        return email;
    };
    const setAttempts = (key, attempts) => dbPool.query(
        `INSERT INTO rate_limits (key_hash, attempts, resets_at)
         VALUES ($1, $2, CURRENT_TIMESTAMP + INTERVAL '5 minutes')
         ON CONFLICT (key_hash) DO UPDATE SET attempts = EXCLUDED.attempts`,
        [key, attempts]
    );
    const attempts = async (key) => (await dbPool.query(
        'SELECT attempts FROM rate_limits WHERE key_hash = $1', [key]
    )).rows[0]?.attempts;
    const failures = async (email, ip, count) => {
        for (let i = 0; i < count; i += 1) {
            assert.equal((await login(email, WRONG, ip)).status, 401);
        }
    };

    await t.test('repeated failures block one address for one account only', async () => {
        const email = await createUser('pair');
        const ip = newIp();
        await failures(email, ip, 5);

        const blocked = await login(email, PASSWORD, ip);
        assert.equal(blocked.status, 429);
        assert.equal(blocked.body.errorCode, 'TOO_MANY_ATTEMPTS');
        assert.match(blocked.body.message, /Try again in 15 minutes\./);
        const retryAfter = Number(blocked.headers.get('retry-after'));
        assert.ok(retryAfter > 800 && retryAfter <= 900);
        assert.equal(blocked.headers.get('set-cookie'), null);

        // The owner, elsewhere, is not locked out.
        assert.equal((await login(email, PASSWORD, newIp())).status, 200);
        // A made-up address in front of the real one changes nothing.
        assert.equal((await login(email, PASSWORD, `198.51.100.7, ${ip}`)).status, 429);

        // The block ends with its window.
        await dbPool.query(
            `UPDATE rate_limits SET resets_at = CURRENT_TIMESTAMP - INTERVAL '1 second'
             WHERE key_hash = $1`,
            [rateLimitKey('loginIpAccount', ip, email)]
        );
        assert.equal((await login(email, PASSWORD, ip)).status, 200);
    });

    await t.test('unknown accounts are limited in the same way', async () => {
        const ip = newIp();
        await failures(address('nobody'), ip, 5);
        assert.equal((await login(address('nobody'), WRONG, ip)).status, 429);
    });

    await t.test('parallel guesses cannot exceed the limit', async () => {
        const ip = newIp();
        const results = await Promise.all(
            Array.from({ length: 12 }, () => login(address('burst'), WRONG, ip))
        );
        assert.equal(results.filter(({ status }) => status === 401).length, 5);
        assert.equal(results.filter(({ status }) => status === 429).length, 7);
    });

    await t.test('a correct password resets the pair and refunds shared counters', async () => {
        const email = await createUser('success');
        const ip = newIp();
        const ipKey = rateLimitKey('loginIp', ip);
        await failures(email, ip, 4);
        assert.equal((await login(email, PASSWORD, ip)).status, 200);
        assert.equal(await attempts(ipKey), 4);
        await failures(email, ip, 5);

        const unverified = await createUser('unverified', false);
        assert.equal((await login(unverified, PASSWORD, ip)).status, 403);
        assert.equal(await attempts(ipKey), 9);
    });

    await t.test('one address is limited across many accounts', async () => {
        const ip = newIp();
        await setAttempts(rateLimitKey('loginIp', ip), AUTH_LIMITS.loginIp.limit);
        assert.equal((await login(address('spray'), WRONG, ip)).status, 429);
    });

    await t.test('one account is limited across many addresses until a reset', async () => {
        const email = await createUser('spread');
        const ip = newIp();
        await failures(email, ip, 5);
        await setAttempts(rateLimitKey('loginAccount', email), AUTH_LIMITS.loginAccount.limit);
        assert.equal((await login(email, PASSWORD, newIp())).status, 429);

        await post('forgot-password', { email }, ip);
        const token = outbox.at(-1).match(/#token=([\w-]{43})/)[1];
        const password = 'a-brand-new-password';
        assert.equal((await post('reset-password', { token, password }, ip)).status, 200);
        assert.equal((await login(email, password, ip)).status, 200);
    });

    await t.test('without a known address only account limits apply', async () => {
        const email = address('direct');
        await failures(email, undefined, 5);
        assert.equal((await login(email, WRONG)).status, 429);
        assert.equal(await attempts(rateLimitKey('loginIp', null)), undefined);
        assert.equal((await login(address('direct-other'), WRONG)).status, 401);
    });

    await t.test('link requests are limited by account and by address', async () => {
        for (const email of [await createUser('links'), address('links-nobody')]) {
            for (let i = 0; i < 5; i += 1) {
                assert.equal((await post('forgot-password', { email }, newIp())).status, 200);
            }
            assert.equal((await post('forgot-password', { email }, newIp())).status, 429);
            // Each kind of link has its own allowance.
            assert.equal((await post('verification-email', { email }, newIp())).status, 200);
        }

        const ip = newIp();
        await setAttempts(rateLimitKey('linkIp', ip), AUTH_LIMITS.linkIp.limit);
        for (const path of ['forgot-password', 'verification-email']) {
            assert.equal((await post(path, { email: address('other') }, ip)).status, 429);
        }
    });

    await t.test('registrations are limited by address', async () => {
        const ip = newIp();
        await setAttempts(rateLimitKey('registerIp', ip), AUTH_LIMITS.registerIp.limit);
        const response = await post('register', {
            first_name: 'Rate', last_name: 'Test', email: address('new'), password: PASSWORD
        }, ip);
        assert.equal(response.status, 429);
    });
});
