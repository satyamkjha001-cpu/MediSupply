import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import app from '../../src/app.js';
import dbPool from '../../src/config/database.js';
import { ACCESS_COOKIE_NAME, CSRF_COOKIE_NAME } from '../../src/config/cookies.js';
import { signAccessToken } from '../../src/utils/jwt.js';

const csrfToken = 'rfq-workflow-test-csrf-token';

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

const cookieHeader = (accessToken) =>
    `${ACCESS_COOKIE_NAME}=${accessToken}; ${CSRF_COOKIE_NAME}=${csrfToken}`;

const makeRequest = async (baseUrl, path, {
    user,
    method = 'GET',
    body
} = {}) => {
    const token = user ? await signAccessToken(user.id) : null;
    return fetch(`${baseUrl}${path}`, {
        method,
        headers: {
            Origin: 'http://localhost:3000',
            ...(user ? { Cookie: cookieHeader(token) } : {}),
            ...(user && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) ? {
                'X-CSRF-Token': csrfToken
            } : {}),
            ...(body !== undefined ? {
                'Content-Type': 'application/json',
            } : {})
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    });
};

test('RFQ lifecycle, visibility, invitations, activity, and authorization', async (t) => {
    const suffix = randomUUID();
    const users = {};
    const organizations = {};
    const rfqIds = [];
    const { server, baseUrl } = await startServer();

    try {
        const client = await dbPool.connect();
        try {
            await client.query('BEGIN');

            for (const [key, role] of [
                ['buyerA', 'buyer'],
                ['buyerB', 'buyer'],
                ['supplierA', 'supplier'],
                ['supplierB', 'supplier']
            ]) {
                const result = await client.query(
                    `INSERT INTO users
                        (first_name, last_name, email, password_hash, platform_role, email_verified_at)
                     VALUES ($1, 'RFQ Test', $2, 'test-hash', $3, CURRENT_TIMESTAMP)
                     RETURNING id`,
                    [key, `${key}-${suffix}@example.test`, role]
                );
                users[key] = { id: result.rows[0].id, platform_role: role };
            }

            for (const [key, role] of [
                ['buyerA', 'buyer'],
                ['buyerB', 'buyer'],
                ['supplierA', 'supplier'],
                ['supplierB', 'supplier']
            ]) {
                const organization = await client.query(
                    `INSERT INTO organizations (name, email)
                     VALUES ($1, $2)
                     RETURNING id`,
                    [`${key} ${suffix}`, `${key}-${suffix}@org.example.test`]
                );
                organizations[key] = organization.rows[0].id;
                await client.query(
                    `INSERT INTO organization_members
                        (organization_id, user_id, membership_role, status)
                     VALUES ($1, $2, 'owner', 'active')`,
                    [organizations[key], users[key].id]
                );
                await client.query(
                    `INSERT INTO organization_verifications
                        (organization_id, role_type, status)
                     VALUES ($1, $2, 'approved')`,
                    [organizations[key], role]
                );
            }

            await client.query('COMMIT');
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }

        t.after(async () => {
            await closeServer(server);
            const cleanup = await dbPool.connect();
            try {
                await cleanup.query('BEGIN');
                await cleanup.query(
                    'DELETE FROM notifications WHERE recipient_user_id = ANY($1::bigint[])',
                    [Object.values(users).map((user) => user.id)]
                );
                await cleanup.query(
                    'DELETE FROM audit_logs WHERE organization_id = ANY($1::bigint[])',
                    [Object.values(organizations)]
                );
                await cleanup.query(
                    'DELETE FROM rfq_invitations WHERE rfq_id = ANY($1::bigint[])',
                    [rfqIds.length > 0 ? rfqIds : [-1]]
                );
                await cleanup.query(
                    'DELETE FROM rfq_items WHERE rfq_id = ANY($1::bigint[])',
                    [rfqIds.length > 0 ? rfqIds : [-1]]
                );
                await cleanup.query(
                    'DELETE FROM rfqs WHERE id = ANY($1::bigint[])',
                    [rfqIds.length > 0 ? rfqIds : [-1]]
                );
                for (const organizationId of Object.values(organizations)) {
                    await cleanup.query(
                        'DELETE FROM organization_verifications WHERE organization_id = $1',
                        [organizationId]
                    );
                    await cleanup.query(
                        'DELETE FROM organization_members WHERE organization_id = $1',
                        [organizationId]
                    );
                    await cleanup.query(
                        'DELETE FROM organizations WHERE id = $1',
                        [organizationId]
                    );
                }
                await cleanup.query(
                    'DELETE FROM users WHERE email LIKE $1',
                    [`%-${suffix}@example.test`]
                );
                await cleanup.query('COMMIT');
            } catch (error) {
                await cleanup.query('ROLLBACK');
                throw error;
            } finally {
                cleanup.release();
            }
        });

        await t.test('buyer can create, list, edit, publish, and close a public RFQ', async () => {
            const createResponse = await makeRequest(
                baseUrl,
                `/api/organizations/${organizations.buyerA}/rfqs`,
                {
                    user: users.buyerA,
                    method: 'POST',
                    body: {
                        title: 'E2E public RFQ',
                        description: 'Public RFQ integration test',
                        visibility: 'public',
                        delivery_location: 'Bengaluru',
                        currency: 'INR',
                        submission_deadline: '2030-01-01T00:00:00.000Z',
                        items: [
                            {
                                product_name: 'Paracetamol',
                                required_quantity: 100,
                                unit: 'boxes'
                            },
                            {
                                product_name: 'Vitamin B12',
                                required_quantity: 50,
                                unit: 'bottles'
                            }
                        ]
                    }
                }
            );
            assert.equal(createResponse.status, 201);
            const createBody = await createResponse.json();
            const publicRfq = createBody.data;
            rfqIds.push(publicRfq.id);

            const listResponse = await makeRequest(
                baseUrl,
                `/api/organizations/${organizations.buyerA}/rfqs`,
                { user: users.buyerA }
            );
            assert.equal(listResponse.status, 200);
            const listBody = await listResponse.json();
            assert.ok(listBody.data.some((rfq) => String(rfq.id) === String(publicRfq.id)));

            const forbiddenList = await makeRequest(
                baseUrl,
                `/api/organizations/${organizations.buyerA}/rfqs`,
                { user: users.buyerB }
            );
            assert.equal(forbiddenList.status, 404);

            const editResponse = await makeRequest(
                baseUrl,
                `/api/rfqs/${publicRfq.id}`,
                {
                    user: users.buyerA,
                    method: 'PATCH',
                    body: {
                        title: 'E2E public RFQ edited',
                        description: 'Edited public RFQ',
                        visibility: 'public',
                        delivery_location: 'Bengaluru',
                        currency: 'INR',
                        submission_deadline: '2030-01-01T00:00:00.000Z',
                        items: [
                            {
                                product_name: 'Paracetamol 500mg',
                                required_quantity: 125,
                                unit: 'boxes'
                            }
                        ]
                    }
                }
            );
            assert.equal(editResponse.status, 200);

            const publishResponse = await makeRequest(
                baseUrl,
                `/api/rfqs/${publicRfq.id}/publish`,
                { user: users.buyerA, method: 'POST' }
            );
            assert.equal(publishResponse.status, 200);
            const publishBody = await publishResponse.json();
            assert.equal(publishBody.data.status, 'published');

            const detailResponse = await makeRequest(
                baseUrl,
                `/api/rfqs/${publicRfq.id}`,
                { user: users.supplierA }
            );
            assert.equal(detailResponse.status, 200);

            const discoveryResponse = await makeRequest(
                baseUrl,
                `/api/rfqs/discovery?supplier_organization_id=${organizations.supplierA}`,
                { user: users.supplierA }
            );
            assert.equal(discoveryResponse.status, 200);
            const discoveryBody = await discoveryResponse.json();
            assert.ok(discoveryBody.data.some((rfq) => String(rfq.id) === String(publicRfq.id)));

            const closeResponse = await makeRequest(
                baseUrl,
                `/api/rfqs/${publicRfq.id}/close`,
                { user: users.buyerA, method: 'POST' }
            );
            assert.equal(closeResponse.status, 200);
            const closeBody = await closeResponse.json();
            assert.equal(closeBody.data.status, 'closed');
        });

        await t.test('private RFQ invitations enforce supplier visibility and duplicate prevention', async () => {
            const createResponse = await makeRequest(
                baseUrl,
                `/api/organizations/${organizations.buyerA}/rfqs`,
                {
                    user: users.buyerA,
                    method: 'POST',
                    body: {
                        title: 'E2E private RFQ',
                        visibility: 'private',
                        currency: 'INR',
                        submission_deadline: '2030-01-01T00:00:00.000Z',
                        items: [
                            {
                                product_name: 'Insulin',
                                required_quantity: 20,
                                unit: 'packs'
                            }
                        ]
                    }
                }
            );
            assert.equal(createResponse.status, 201);
            const createBody = await createResponse.json();
            const privateRfq = createBody.data;
            rfqIds.push(privateRfq.id);

            const supplierBBefore = await makeRequest(
                baseUrl,
                `/api/rfqs/${privateRfq.id}`,
                { user: users.supplierB }
            );
            assert.equal(supplierBBefore.status, 404);

            const inviteResponse = await makeRequest(
                baseUrl,
                `/api/rfqs/${privateRfq.id}/invitations`,
                {
                    user: users.buyerA,
                    method: 'POST',
                    body: { supplier_organization_id: organizations.supplierA }
                }
            );
            assert.equal(inviteResponse.status, 201);

            const duplicateResponse = await makeRequest(
                baseUrl,
                `/api/rfqs/${privateRfq.id}/invitations`,
                {
                    user: users.buyerA,
                    method: 'POST',
                    body: { supplier_organization_id: organizations.supplierA }
                }
            );
            assert.equal(duplicateResponse.status, 409);

            const supplierADetail = await makeRequest(
                baseUrl,
                `/api/rfqs/${privateRfq.id}`,
                { user: users.supplierA }
            );
            assert.equal(supplierADetail.status, 404);

            const discoveryResponse = await makeRequest(
                baseUrl,
                `/api/rfqs/discovery?supplier_organization_id=${organizations.supplierA}`,
                { user: users.supplierA }
            );
            assert.equal(discoveryResponse.status, 200);
            const discoveryBody = await discoveryResponse.json();
            assert.ok(!discoveryBody.data.some((rfq) => String(rfq.id) === String(privateRfq.id)));

            const publishResponse = await makeRequest(
                baseUrl,
                `/api/rfqs/${privateRfq.id}/publish`,
                { user: users.buyerA, method: 'POST' }
            );
            assert.equal(publishResponse.status, 200);

            const supplierAAfter = await makeRequest(
                baseUrl,
                `/api/rfqs/${privateRfq.id}`,
                { user: users.supplierA }
            );
            assert.equal(supplierAAfter.status, 200);

            const supplierBAfter = await makeRequest(
                baseUrl,
                `/api/rfqs/${privateRfq.id}`,
                { user: users.supplierB }
            );
            assert.equal(supplierBAfter.status, 404);

            const discoveryAfter = await makeRequest(
                baseUrl,
                `/api/rfqs/discovery?supplier_organization_id=${organizations.supplierA}`,
                { user: users.supplierA }
            );
            assert.equal(discoveryAfter.status, 200);
            const discoveryAfterBody = await discoveryAfter.json();
            assert.ok(discoveryAfterBody.data.some((rfq) => String(rfq.id) === String(privateRfq.id)));

            const supplierBDiscovery = await makeRequest(
                baseUrl,
                `/api/rfqs/discovery?supplier_organization_id=${organizations.supplierB}`,
                { user: users.supplierB }
            );
            assert.equal(supplierBDiscovery.status, 200);
            const supplierBDiscoveryBody = await supplierBDiscovery.json();
            assert.ok(!supplierBDiscoveryBody.data.some((rfq) => String(rfq.id) === String(privateRfq.id)));

            const cancelResponse = await makeRequest(
                baseUrl,
                `/api/rfqs/${privateRfq.id}/cancel`,
                { user: users.buyerA, method: 'POST' }
            );
            assert.equal(cancelResponse.status, 200);
        });

        await t.test('invalid transitions and unauthorized mutations are rejected', async () => {
            const createResponse = await makeRequest(
                baseUrl,
                `/api/organizations/${organizations.buyerA}/rfqs`,
                {
                    user: users.buyerA,
                    method: 'POST',
                    body: {
                        title: 'E2E transition RFQ',
                        currency: 'INR',
                        submission_deadline: '2030-01-01T00:00:00.000Z',
                        items: [{ product_name: 'Test item', required_quantity: 1 }]
                    }
                }
            );
            assert.equal(createResponse.status, 201);
            const rfq = (await createResponse.json()).data;
            rfqIds.push(rfq.id);

            const closeDraft = await makeRequest(
                baseUrl,
                `/api/rfqs/${rfq.id}/close`,
                { user: users.buyerA, method: 'POST' }
            );
            assert.equal(closeDraft.status, 409);

            const unauthorizedEdit = await makeRequest(
                baseUrl,
                `/api/rfqs/${rfq.id}`,
                {
                    user: users.buyerB,
                    method: 'PATCH',
                    body: {
                        title: 'Unauthorized edit',
                        currency: 'INR',
                        submission_deadline: '2030-01-01T00:00:00.000Z',
                        items: [{ product_name: 'Unauthorized', required_quantity: 1 }]
                    }
                }
            );
            assert.equal(unauthorizedEdit.status, 404);

            const publish = await makeRequest(
                baseUrl,
                `/api/rfqs/${rfq.id}/publish`,
                { user: users.buyerA, method: 'POST' }
            );
            assert.equal(publish.status, 200);

            const publishAgain = await makeRequest(
                baseUrl,
                `/api/rfqs/${rfq.id}/publish`,
                { user: users.buyerA, method: 'POST' }
            );
            assert.equal(publishAgain.status, 409);

            const editPublished = await makeRequest(
                baseUrl,
                `/api/rfqs/${rfq.id}`,
                {
                    user: users.buyerA,
                    method: 'PATCH',
                    body: {
                        title: 'Published edit attempt',
                        currency: 'INR',
                        submission_deadline: '2030-01-01T00:00:00.000Z',
                        items: [{ product_name: 'Published edit', required_quantity: 2 }]
                    }
                }
            );
            assert.equal(editPublished.status, 409);

            const activity = await makeRequest(
                baseUrl,
                `/api/rfqs/${rfq.id}/activity`,
                { user: users.buyerA }
            );
            assert.equal(activity.status, 200);
            const activityBody = await activity.json();
            assert.ok(activityBody.data.some((entry) => entry.action === 'rfq.published'));
        });

        await t.test('activity and invitation notifications persist and remain owner-scoped', async () => {
            const db = await dbPool.connect();
            try {
                const activityCount = await db.query(
                    `SELECT COUNT(*)::int AS count
                     FROM audit_logs
                     WHERE action LIKE 'rfq.%'
                       AND organization_id = $1`,
                    [organizations.buyerA]
                );
                assert.ok(activityCount.rows[0].count >= 3);

                const notificationCount = await db.query(
                    `SELECT COUNT(*)::int AS count
                     FROM notifications
                     WHERE recipient_user_id = $1
                       AND type = 'rfq.invitation'`,
                    [users.supplierA.id]
                );
                assert.ok(notificationCount.rows[0].count >= 1);

                const notificationResponse = await makeRequest(
                    baseUrl,
                    '/api/notifications',
                    { user: users.supplierA }
                );
                assert.equal(notificationResponse.status, 200);
                const notificationBody = await notificationResponse.json();
                assert.ok(notificationBody.data.length >= 1);
            } finally {
                db.release();
            }
        });

        await t.test('unauthenticated and invalid RFQ requests are rejected', async () => {
            const unauthenticated = await makeRequest(baseUrl, '/api/rfqs/1');
            assert.equal(unauthenticated.status, 401);

            const invalidDetail = await makeRequest(
                baseUrl,
                '/api/rfqs/not-an-id',
                { user: users.buyerA }
            );
            assert.equal(invalidDetail.status, 400);

            const invalidCreate = await makeRequest(
                baseUrl,
                `/api/organizations/${organizations.buyerA}/rfqs`,
                {
                    user: users.buyerA,
                    method: 'POST',
                    body: { title: 'x' }
                }
            );
            assert.equal(invalidCreate.status, 400);
        });
    } finally {
        if (!server.listening) return;
    }
});
