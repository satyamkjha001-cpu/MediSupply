import test from 'node:test';
import assert from 'node:assert/strict';

import { normalizeIp } from '../../src/utils/client-ip.js';

test('client addresses are normalized for counting', () => {
    assert.equal(normalizeIp('203.0.113.9'), '203.0.113.9');
    assert.equal(normalizeIp('::ffff:203.0.113.9'), '203.0.113.9');
    assert.equal(normalizeIp('2001:db8:1:2:aaaa::1'), '2001:db8:1:2::/64');
    assert.equal(normalizeIp('2001:0db8:0001:0002:ffff:1:2:3'), '2001:db8:1:2::/64');
    assert.equal(normalizeIp('2001:db8::1'), '2001:db8:0:0::/64');
    assert.equal(normalizeIp('fe80::1%en0'), 'fe80:0:0:0::/64');
    assert.equal(normalizeIp('not-an-ip'), null);
    assert.equal(normalizeIp(undefined), null);
});
