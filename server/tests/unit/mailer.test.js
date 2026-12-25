import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

test('production refuses to send email instead of logging its links', () => {
    const script = `
        const { sendEmail } = await import('./src/utils/mailer.js');
        try {
            await sendEmail({ to: 'a@example.test', subject: 's', text: 'secret-link' });
        } catch (error) {
            console.log(error.errorCode);
        }`;
    const { stdout, stderr } = spawnSync(
        process.execPath,
        ['--input-type=module', '-e', script],
        {
            encoding: 'utf8',
            env: {
                ...process.env,
                NODE_ENV: 'production',
                TRUSTED_PROXIES: 'none',
                FRONTEND_ORIGIN: 'https://app.example.test'
            }
        }
    );

    assert.match(stdout, /EMAIL_UNAVAILABLE/, stderr);
    assert.doesNotMatch(stdout + stderr, /secret-link/);
});
