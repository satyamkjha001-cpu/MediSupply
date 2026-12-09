import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import app from '../../src/app.js';
import dbPool from '../../src/config/database.js';
import { ACCESS_COOKIE_NAME, CSRF_COOKIE_NAME } from '../../src/config/cookies.js';
import { signAccessToken } from '../../src/utils/jwt.js';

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

const csrfToken = 'authorization-test-csrf-token';
const cookieHeader = (accessToken) =>
    `${ACCESS_COOKIE_NAME}=${accessToken}; ${CSRF_COOKIE_NAME}=${csrfToken}`;

const makeRequest = (baseUrl, path, {
    user,
    method = 'GET',
    body
} = {}) => signAccessToken(user.id).then((token) => fetch(`${baseUrl}${path}`, {
    method,
    headers: {
        Origin: 'http://localhost:3000',
        ...(user ? { Cookie: cookieHeader(token) } : {}),
        ...(body !== undefined ? {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrfToken
        } : {})
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
}));

test('authorization enforces platform role, organization membership, and verification', async (t) => {
    const suffix = randomUUID();
    const users = {};
    const organizations = {};
    const productIds = [];
    const { server, baseUrl } = await startServer();

    try {
        const client = await dbPool.connect();
        try {
            await client.query('BEGIN');

            for (const role of ['buyer', 'supplier', 'pendingSupplier', 'outsider', 'admin']) {
                const platformRole = role === 'admin'
                    ? 'admin'
                    : role === 'supplier' || role === 'pendingSupplier'
                        ? 'supplier'
                        : 'buyer';
                const result = await client.query(
                    `INSERT INTO users
                        (first_name, last_name, email, password_hash, platform_role, email_verified_at)
                     VALUES ($1, $2, $3, 'test-hash', $4, CURRENT_TIMESTAMP)
                     RETURNING id`,
                    [role, 'Authorization Test', `${role}-${suffix}@example.test`, platformRole]
                );
                users[role] = { id: result.rows[0].id, platform_role: platformRole };
            }

            for (const [key, owner, verificationRole, status] of [
                ['buyer', 'buyer', 'buyer', 'pending'],
                ['otherBuyer', 'outsider', 'buyer', 'approved'],
                ['supplier', 'supplier', 'supplier', 'approved'],
                ['pendingSupplier', 'pendingSupplier', 'supplier', 'pending'],
                ['otherSupplier', 'outsider', 'supplier', 'approved']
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
                    [organizations[key], users[owner].id]
                );
                await client.query(
                    `INSERT INTO organization_verifications
                        (organization_id, role_type, status)
                     VALUES ($1, $2, $3)`,
                    [organizations[key], verificationRole, status]
                );
            }

            const product = await client.query(
                `INSERT INTO products (name) VALUES ($1) RETURNING id`,
                [`Test product ${suffix}`]
            );
            productIds.push(product.rows[0].id);
            await client.query('COMMIT');
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }

        t.after(async () => {
            await closeServer(server);
            const client = await dbPool.connect();
            try {
                await client.query('BEGIN');
                for (const productId of productIds) {
                    await client.query(
                        'DELETE FROM supplier_products WHERE product_id = $1',
                        [productId]
                    );
                    await client.query('DELETE FROM products WHERE id = $1', [productId]);
                }
                await client.query(
                    'DELETE FROM audit_logs WHERE organization_id = ANY($1::bigint[])',
                    [Object.values(organizations)]
                );
                for (const id of Object.values(organizations)) {
                    await client.query(
                        'DELETE FROM organization_verifications WHERE organization_id = $1',
                        [id]
                    );
                    await client.query(
                        'DELETE FROM organization_members WHERE organization_id = $1',
                        [id]
                    );
                    await client.query('DELETE FROM organizations WHERE id = $1', [id]);
                }
                await client.query(
                    'DELETE FROM users WHERE email LIKE $1',
                    [`%-${suffix}@example.test`]
                );
                await client.query('COMMIT');
            } catch (error) {
                await client.query('ROLLBACK');
                throw error;
            } finally {
                client.release();
                await dbPool.end();
            }
        });

        await t.test('unauthenticated requests are rejected and catalog reads remain public', async () => {
            const privateResponse = await fetch(`${baseUrl}/api/organizations`);
            assert.equal(privateResponse.status, 401);

            const catalogResponse = await fetch(`${baseUrl}/api/products`);
            assert.equal(catalogResponse.status, 200);

            const supplierResponse = await fetch(`${baseUrl}/api/suppliers`);
            assert.equal(supplierResponse.status, 401);

            const supplierDiscovery = await makeRequest(
                baseUrl,
                '/api/suppliers',
                { user: users.supplier }
            );
            assert.equal(supplierDiscovery.status, 403);

            const buyerDiscovery = await makeRequest(
                baseUrl,
                '/api/suppliers',
                { user: users.buyer }
            );
            assert.equal(buyerDiscovery.status, 200);
            const discoveryBody = await buyerDiscovery.json();
            assert.ok(
                discoveryBody.data.every((supplier) =>
                    supplier.verification_status === 'approved'
                )
            );
        });

        await t.test('membership allows own organization and conceals another organization', async () => {
            const own = await makeRequest(
                baseUrl,
                `/api/organizations/${organizations.buyer}`,
                { user: users.buyer }
            );
            assert.equal(own.status, 200);

            const foreign = await makeRequest(
                baseUrl,
                `/api/organizations/${organizations.otherBuyer}`,
                { user: users.buyer }
            );
            assert.equal(foreign.status, 404);
        });

        await t.test('platform roles block cross-category operations', async () => {
            const buyerSupplierAction = await makeRequest(
                baseUrl,
                `/api/suppliers/${organizations.supplier}/products`,
                {
                    user: users.buyer,
                    method: 'POST',
                    body: { product_id: productIds[0] }
                }
            );
            assert.equal(buyerSupplierAction.status, 403);

            const supplierBuyerAction = await makeRequest(
                baseUrl,
                '/api/organizations',
                {
                    user: users.supplier,
                    method: 'POST',
                    body: {
                        name: `Unauthorized ${suffix}`,
                        email: `unauthorized-${suffix}@org.example.test`
                    }
                }
            );
            assert.equal(supplierBuyerAction.status, 403);
        });

        await t.test('unverified suppliers cannot publish product listings', async () => {
            const buyerRead = await makeRequest(
                baseUrl,
                `/api/suppliers/${organizations.pendingSupplier}`,
                { user: users.buyer }
            );
            assert.equal(buyerRead.status, 403);

            const supplierRead = await makeRequest(
                baseUrl,
                `/api/suppliers/${organizations.pendingSupplier}`,
                { user: users.pendingSupplier }
            );
            assert.equal(supplierRead.status, 200);

            const response = await makeRequest(
                baseUrl,
                `/api/suppliers/${organizations.pendingSupplier}/products`,
                {
                    user: users.pendingSupplier,
                    method: 'POST',
                    body: { product_id: productIds[0] }
                }
            );
            assert.equal(response.status, 403);
        });

        await t.test('supplier owners can publish listings only for their verified organization', async () => {
            const own = await makeRequest(
                baseUrl,
                `/api/suppliers/${organizations.supplier}/products`,
                {
                    user: users.supplier,
                    method: 'POST',
                    body: { product_id: productIds[0] }
                }
            );
            assert.equal(own.status, 201);

            const foreign = await makeRequest(
                baseUrl,
                `/api/suppliers/${organizations.otherSupplier}/products`,
                {
                    user: users.supplier,
                    method: 'POST',
                    body: { product_id: productIds[0] }
                }
            );
            assert.equal(foreign.status, 404);
        });

        await t.test('administrative product writes are restricted to admins', async () => {
            const buyer = await makeRequest(
                baseUrl,
                '/api/products',
                {
                    user: users.buyer,
                    method: 'POST',
                    body: { name: `Buyer product ${suffix}` }
                }
            );
            assert.equal(buyer.status, 403);

            const admin = await makeRequest(
                baseUrl,
                '/api/products',
                {
                    user: users.admin,
                    method: 'POST',
                    body: { name: `Admin product ${suffix}` }
                }
            );
            assert.equal(admin.status, 200);
            const responseBody = await admin.json();
            if (responseBody.id) productIds.push(responseBody.id);
        });

        await t.test('admin role assignment is protected and registration cannot set admin', async () => {
            const denied = await makeRequest(
                baseUrl,
                `/api/users/${users.outsider.id}/platform-role`,
                {
                    user: users.buyer,
                    method: 'PATCH',
                    body: { platform_role: 'admin' }
                }
            );
            assert.equal(denied.status, 403);

            const assigned = await makeRequest(
                baseUrl,
                `/api/users/${users.outsider.id}/platform-role`,
                {
                    user: users.admin,
                    method: 'PATCH',
                    body: { platform_role: 'supplier' }
                }
            );
            assert.equal(assigned.status, 200);
            const assignedBody = await assigned.json();
            assert.equal(assignedBody.data.platform_role, 'supplier');

            const invalidRole = await makeRequest(
                baseUrl,
                `/api/users/${users.outsider.id}/platform-role`,
                {
                    user: users.admin,
                    method: 'PATCH',
                    body: { platform_role: 'root' }
                }
            );
            assert.equal(invalidRole.status, 400);

            const currentSession = await makeRequest(
                baseUrl,
                '/api/auth/me',
                { user: users.outsider }
            );
            assert.equal(currentSession.status, 200);
            assert.equal((await currentSession.json()).data.platform_role, 'supplier');

            const registration = await fetch(`${baseUrl}/api/auth/register`, {
                method: 'POST',
                headers: {
                    Origin: 'http://localhost:3000',
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    first_name: 'New',
                    last_name: 'User',
                    email: `new-${suffix}@example.test`,
                    password: 'a-long-test-password',
                    platform_role: 'admin'
                })
            });
            assert.equal(registration.status, 400);
        });

        await t.test('new organizations receive active owner membership', async () => {
            const response = await makeRequest(
                baseUrl,
                '/api/organizations',
                {
                    user: users.buyer,
                    method: 'POST',
                    body: {
                        name: `Created Buyer ${suffix}`,
                        email: `created-buyer-${suffix}@org.example.test`
                    }
                }
            );
            assert.equal(response.status, 200);
            const organization = await response.json();
            organizations.createdBuyer = organization.id;

            const membership = await dbPool.query(
                `SELECT membership_role, status
                 FROM organization_members
                 WHERE organization_id = $1 AND user_id = $2`,
                [organization.id, users.buyer.id]
            );
            assert.equal(membership.rows[0]?.membership_role, 'owner');
            assert.equal(membership.rows[0]?.status, 'active');
        });

        await t.test('supplier onboarding creates an owner membership and rejects foreign organization IDs', async () => {
            const forbiddenExistingOrg = await makeRequest(
                baseUrl,
                '/api/suppliers',
                {
                    user: users.supplier,
                    method: 'POST',
                    body: { organization_id: Number(organizations.otherSupplier) }
                }
            );
            assert.equal(forbiddenExistingOrg.status, 404);

            const created = await makeRequest(
                baseUrl,
                '/api/suppliers',
                {
                    user: users.supplier,
                    method: 'POST',
                    body: {
                        name: `Created Supplier ${suffix}`,
                        email: `created-supplier-${suffix}@org.example.test`
                    }
                }
            );
            assert.equal(created.status, 201);
            const supplier = await created.json();
            organizations.createdSupplier = supplier.data.id;

            const membership = await dbPool.query(
                `SELECT membership_role, status
                 FROM organization_members
                 WHERE organization_id = $1 AND user_id = $2`,
                [organizations.createdSupplier, users.supplier.id]
            );
            assert.equal(membership.rows[0]?.membership_role, 'owner');
            assert.equal(membership.rows[0]?.status, 'active');
        });
    } finally {
        // The test cleanup hook owns server/database shutdown once registered.
    }
});
