import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import app from '../../src/app.js';
import dbPool from '../../src/config/database.js';
import { ACCESS_COOKIE_NAME, CSRF_COOKIE_NAME } from '../../src/config/cookies.js';
import { signAccessToken } from '../../src/utils/jwt.js';

const csrfToken = 'quotation-workflow-test-csrf-token';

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
            ...(user && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)
                ? { 'X-CSRF-Token': csrfToken }
                : {}),
            ...(body !== undefined ? { 'Content-Type': 'application/json' } : {})
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    });
};

test('quotation lifecycle, revisions, decisions, awards, and authorization', async (t) => {
    const suffix = randomUUID();
    const users = {};
    const organizations = {};
    const rfqIds = [];
    const quotationIds = [];
    const { server, baseUrl } = await startServer();

    try {
        const client = await dbPool.connect();
        let publicRfqId;
        let privateRfqId;
        let publicItemIds = [];
        let privateItemId;
        try {
            await client.query('BEGIN');

            for (const [key, role] of [
                ['buyerA', 'buyer'],
                ['buyerB', 'buyer'],
                ['supplierA', 'supplier'],
                ['supplierB', 'supplier']
            ]) {
                const user = await client.query(
                    `INSERT INTO users
                        (first_name, last_name, email, password_hash, platform_role, email_verified_at)
                     VALUES ($1, 'Quotation Test', $2, 'test-hash', $3, CURRENT_TIMESTAMP)
                     RETURNING id`,
                    [key, `${key}-${suffix}@example.test`, role]
                );
                users[key] = { id: user.rows[0].id, platform_role: role };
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

            const publicRfq = await client.query(
                `INSERT INTO rfqs (
                    buyer_organization_id, created_by, title,
                    visibility, status, currency, submission_deadline,
                    published_at
                 )
                 VALUES ($1, $2, $3, 'public', 'published', 'INR',
                         '2030-01-01T00:00:00Z', CURRENT_TIMESTAMP)
                 RETURNING id`,
                [organizations.buyerA, users.buyerA.id, `Public RFQ ${suffix}`]
            );
            publicRfqId = publicRfq.rows[0].id;
            rfqIds.push(publicRfqId);

            publicItemIds = [];
            for (const name of ['Paracetamol', 'Vitamin B12']) {
                const item = await client.query(
                    `INSERT INTO rfq_items (
                        rfq_id, product_name, required_quantity, unit
                     )
                     VALUES ($1, $2, 100, 'boxes')
                     RETURNING id`,
                    [publicRfqId, name]
                );
                publicItemIds.push(item.rows[0].id);
            }

            const privateRfq = await client.query(
                `INSERT INTO rfqs (
                    buyer_organization_id, created_by, title,
                    visibility, status, currency, submission_deadline,
                    published_at
                 )
                 VALUES ($1, $2, $3, 'private', 'published', 'INR',
                         '2030-01-01T00:00:00Z', CURRENT_TIMESTAMP)
                 RETURNING id`,
                [organizations.buyerA, users.buyerA.id, `Private RFQ ${suffix}`]
            );
            privateRfqId = privateRfq.rows[0].id;
            rfqIds.push(privateRfqId);

            const privateItemResult = await client.query(
                `INSERT INTO rfq_items (
                    rfq_id, product_name, required_quantity, unit
                 )
                 VALUES ($1, 'Insulin', 20, 'packs')
                 RETURNING id`,
                [privateRfqId]
            );
            privateItemId = privateItemResult.rows[0].id;

            await client.query(
                `INSERT INTO rfq_invitations (
                    rfq_id, supplier_organization_id, invited_by
                 )
                 VALUES ($1, $2, $3)`,
                [privateRfqId, organizations.supplierA, users.buyerA.id]
            );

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
                    `DELETE FROM notifications
                     WHERE recipient_user_id = ANY($1::bigint[])`,
                    [Object.values(users).map((user) => user.id)]
                );
                await cleanup.query(
                    `DELETE FROM quotation_decisions
                     WHERE rfq_id = ANY($1::bigint[])`,
                    [rfqIds.length > 0 ? rfqIds : [-1]]
                );
                await cleanup.query(
                    `DELETE FROM rfq_awards
                     WHERE rfq_id = ANY($1::bigint[])`,
                    [rfqIds.length > 0 ? rfqIds : [-1]]
                );
                await cleanup.query(
                    `DELETE FROM quotation_items
                     WHERE quotation_version_id IN (
                        SELECT qv.id
                        FROM quotation_versions qv
                        JOIN quotations q ON q.id = qv.quotation_id
                        WHERE q.rfq_id = ANY($1::bigint[])
                     )`,
                    [rfqIds.length > 0 ? rfqIds : [-1]]
                );
                await cleanup.query(
                    `DELETE FROM quotation_versions
                     WHERE quotation_id IN (
                        SELECT id FROM quotations
                        WHERE rfq_id = ANY($1::bigint[])
                     )`,
                    [rfqIds.length > 0 ? rfqIds : [-1]]
                );
                await cleanup.query(
                    `DELETE FROM quotations
                     WHERE rfq_id = ANY($1::bigint[])`,
                    [rfqIds.length > 0 ? rfqIds : [-1]]
                );
                await cleanup.query(
                    `DELETE FROM audit_logs
                     WHERE organization_id = ANY($1::bigint[])`,
                    [Object.values(organizations)]
                );
                await cleanup.query(
                    `DELETE FROM rfq_invitations
                     WHERE rfq_id = ANY($1::bigint[])`,
                    [rfqIds.length > 0 ? rfqIds : [-1]]
                );
                await cleanup.query(
                    `DELETE FROM rfq_items
                     WHERE rfq_id = ANY($1::bigint[])`,
                    [rfqIds.length > 0 ? rfqIds : [-1]]
                );
                await cleanup.query(
                    `DELETE FROM rfqs
                     WHERE id = ANY($1::bigint[])`,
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

        await t.test('supplier creates, edits, submits, revises, and withdraws', async () => {
            const create = await makeRequest(
                baseUrl,
                `/api/rfqs/${publicRfqId}/quotations`,
                {
                    user: users.supplierA,
                    method: 'POST',
                    body: {
                        supplier_organization_id: organizations.supplierA,
                        notes: 'Initial offer',
                        items: [
                            {
                                rfq_item_id: publicItemIds[0],
                                offered_quantity: 100,
                                unit_price: 12.5,
                                currency: 'INR',
                                tax_percent: 5,
                                lead_time_days: 3
                            }
                        ]
                    }
                }
            );
            assert.equal(create.status, 201);
            const quotation = (await create.json()).data;
            quotationIds.push(quotation.id);
            assert.equal(quotation.latest_version.status, 'draft');

            const duplicate = await makeRequest(
                baseUrl,
                `/api/rfqs/${publicRfqId}/quotations`,
                {
                    user: users.supplierA,
                    method: 'POST',
                    body: {
                        supplier_organization_id: organizations.supplierA,
                        items: [
                            {
                                rfq_item_id: publicItemIds[1],
                                offered_quantity: 50,
                                unit_price: 20,
                                currency: 'INR'
                            }
                        ]
                    }
                }
            );
            assert.equal(duplicate.status, 409);

            const patch = await makeRequest(
                baseUrl,
                `/api/quotations/${quotation.id}/versions/${quotation.latest_version.id}`,
                {
                    user: users.supplierA,
                    method: 'PATCH',
                    body: {
                        notes: 'Edited draft',
                        items: [
                            {
                                rfq_item_id: publicItemIds[0],
                                offered_quantity: 110,
                                unit_price: 11,
                                currency: 'INR',
                                tax_percent: 5,
                                lead_time_days: 2
                            }
                        ]
                    }
                }
            );
            assert.equal(patch.status, 200);

            const submit = await makeRequest(
                baseUrl,
                `/api/quotations/${quotation.id}/versions/${quotation.latest_version.id}/submit`,
                { user: users.supplierA, method: 'POST' }
            );
            assert.equal(submit.status, 200);

            const revision = await makeRequest(
                baseUrl,
                `/api/quotations/${quotation.id}/versions`,
                {
                    user: users.supplierA,
                    method: 'POST',
                    body: {
                        notes: 'Revised offer',
                        items: [
                            {
                                rfq_item_id: publicItemIds[0],
                                offered_quantity: 105,
                                unit_price: 10,
                                currency: 'INR',
                                tax_percent: 5,
                                lead_time_days: 1
                            }
                        ]
                    }
                }
            );
            assert.equal(revision.status, 201);
            const revisionBody = (await revision.json()).data;
            assert.equal(revisionBody.version_number, 2);

            const submitRevision = await makeRequest(
                baseUrl,
                `/api/quotations/${quotation.id}/versions/${revisionBody.id}/submit`,
                { user: users.supplierA, method: 'POST' }
            );
            assert.equal(submitRevision.status, 200);

            const withdraw = await makeRequest(
                baseUrl,
                `/api/quotations/${quotation.id}/versions/${revisionBody.id}/withdraw`,
                { user: users.supplierA, method: 'POST' }
            );
            assert.equal(withdraw.status, 200);

            const versions = await makeRequest(
                baseUrl,
                `/api/quotations/${quotation.id}/versions`,
                { user: users.supplierA }
            );
            assert.equal(versions.status, 200);
            const versionBody = await versions.json();
            assert.equal(versionBody.data.length, 2);
            assert.equal(versionBody.data[0].status, 'submitted');
            assert.equal(versionBody.data[1].status, 'withdrawn');

            const supplierBOther = await makeRequest(
                baseUrl,
                `/api/quotations/${quotation.id}`,
                { user: users.supplierB }
            );
            assert.equal(supplierBOther.status, 404);
        });

        await t.test('buyer lists, compares, rejects, and accepts with award persistence', async () => {
            const privateSupplier = await makeRequest(
                baseUrl,
                `/api/rfqs/${privateRfqId}/quotations`,
                {
                    user: users.supplierA,
                    method: 'POST',
                    body: {
                        supplier_organization_id: organizations.supplierA,
                        items: [
                            {
                                rfq_item_id: privateItemId,
                                offered_quantity: 20,
                                unit_price: 500,
                                currency: 'INR'
                            }
                        ]
                    }
                }
            );
            assert.equal(privateSupplier.status, 201);
            const privateQuotation = (await privateSupplier.json()).data;
            const privateVersionId = privateQuotation.latest_version.id;

            const supplierBPrivate = await makeRequest(
                baseUrl,
                `/api/rfqs/${privateRfqId}/quotations`,
                {
                    user: users.supplierB,
                    method: 'POST',
                    body: {
                        supplier_organization_id: organizations.supplierB,
                        items: [
                            {
                                rfq_item_id: privateItemId,
                                offered_quantity: 20,
                                unit_price: 450,
                                currency: 'INR'
                            }
                        ]
                    }
                }
            );
            assert.equal(supplierBPrivate.status, 404);

            const privateSubmit = await makeRequest(
                baseUrl,
                `/api/quotations/${privateQuotation.id}/versions/${privateVersionId}/submit`,
                { user: users.supplierA, method: 'POST' }
            );
            assert.equal(privateSubmit.status, 200);

            const buyerList = await makeRequest(
                baseUrl,
                `/api/rfqs/${privateRfqId}/quotations`,
                { user: users.buyerA }
            );
            assert.equal(buyerList.status, 200);
            const buyerListBody = await buyerList.json();
            assert.equal(buyerListBody.data.length, 1);

            const unrelatedBuyer = await makeRequest(
                baseUrl,
                `/api/rfqs/${privateRfqId}/quotations`,
                { user: users.buyerB }
            );
            assert.equal(unrelatedBuyer.status, 404);

            const compare = await makeRequest(
                baseUrl,
                `/api/rfqs/${privateRfqId}/quotations/compare`,
                { user: users.buyerA }
            );
            assert.equal(compare.status, 200);

            const reject = await makeRequest(
                baseUrl,
                `/api/rfqs/${privateRfqId}/quotations/${privateQuotation.id}/reject`,
                {
                    user: users.buyerA,
                    method: 'POST',
                    body: {
                        quotation_version_id: privateVersionId,
                        reason: 'Commercial terms rejected'
                    }
                }
            );
            assert.equal(reject.status, 200);

            const decisions = await makeRequest(
                baseUrl,
                `/api/rfqs/${privateRfqId}/quotation-decisions`,
                { user: users.buyerA }
            );
            assert.equal(decisions.status, 200);
            const decisionBody = await decisions.json();
            assert.ok(decisionBody.data.some((decision) => decision.decision === 'rejected'));
        });

        await t.test('acceptance creates one award and rejects invalid or unauthorized decisions', async () => {
            const create = await makeRequest(
                baseUrl,
                `/api/rfqs/${publicRfqId}/quotations`,
                {
                    user: users.supplierB,
                    method: 'POST',
                    body: {
                        supplier_organization_id: organizations.supplierB,
                        items: [
                            {
                                rfq_item_id: publicItemIds[0],
                                offered_quantity: 100,
                                unit_price: 9,
                                currency: 'INR'
                            }
                        ]
                    }
                }
            );
            assert.equal(create.status, 201);
            const quotation = (await create.json()).data;
            quotationIds.push(quotation.id);

            const submit = await makeRequest(
                baseUrl,
                `/api/quotations/${quotation.id}/versions/${quotation.latest_version.id}/submit`,
                { user: users.supplierB, method: 'POST' }
            );
            assert.equal(submit.status, 200);

            const accept = await makeRequest(
                baseUrl,
                `/api/rfqs/${publicRfqId}/quotations/${quotation.id}/accept`,
                {
                    user: users.buyerA,
                    method: 'POST',
                    body: {
                        quotation_version_id: quotation.latest_version.id,
                        reason: 'Best commercial offer'
                    }
                }
            );
            assert.equal(accept.status, 200);

            const acceptAgain = await makeRequest(
                baseUrl,
                `/api/rfqs/${publicRfqId}/quotations/${quotation.id}/accept`,
                {
                    user: users.buyerA,
                    method: 'POST',
                    body: { quotation_version_id: quotation.latest_version.id }
                }
            );
            assert.equal(acceptAgain.status, 409);

            const unrelatedAccept = await makeRequest(
                baseUrl,
                `/api/rfqs/${publicRfqId}/quotations/${quotation.id}/accept`,
                {
                    user: users.buyerB,
                    method: 'POST',
                    body: { quotation_version_id: quotation.latest_version.id }
                }
            );
            assert.equal(unrelatedAccept.status, 404);

            const db = await dbPool.connect();
            try {
                const award = await db.query(
                    `SELECT COUNT(*)::int AS count
                     FROM rfq_awards
                     WHERE rfq_id = $1
                       AND status = 'awarded'`,
                    [publicRfqId]
                );
                assert.equal(award.rows[0].count, 1);

                const rfq = await db.query(
                    'SELECT status FROM rfqs WHERE id = $1',
                    [publicRfqId]
                );
                assert.equal(rfq.rows[0].status, 'awarded');
            } finally {
                db.release();
            }
        });

        await t.test('invalid IDs and unauthenticated requests are rejected', async () => {
            assert.equal(
                (await makeRequest(baseUrl, '/api/quotations/not-an-id')).status,
                401
            );
            assert.equal(
                (
                    await makeRequest(
                        baseUrl,
                        '/api/quotations/not-an-id',
                        { user: users.supplierA }
                    )
                ).status,
                400
            );
            assert.equal(
                (
                    await makeRequest(
                        baseUrl,
                        '/api/rfqs/not-an-id/quotations',
                        { user: users.buyerA }
                    )
                ).status,
                400
            );
        });
    } finally {
        if (!server.listening) return;
    }
});
