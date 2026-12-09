import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const storageDirectory = await mkdtemp(
    path.join(os.tmpdir(), 'medisupply-private-documents-')
);
process.env.DOCUMENT_STORAGE_PATH = storageDirectory;

const [{ default: app }, { default: dbPool }, cookies, jwt] = await Promise.all([
    import('../../src/app.js'),
    import('../../src/config/database.js'),
    import('../../src/config/cookies.js'),
    import('../../src/utils/jwt.js')
]);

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

const csrfToken = 'organization-verification-csrf-token';
const cookieHeader = (token) =>
    `${cookies.ACCESS_COOKIE_NAME}=${token}; ${cookies.CSRF_COOKIE_NAME}=${csrfToken}`;

function makeRequest(baseUrl, route, {
    user,
    method = 'GET',
    body
} = {}) {
    return (async () => {
        const headers = { Origin: 'http://localhost:3000' };
        if (user) {
            headers.Cookie = cookieHeader(await jwt.signAccessToken(user.id));
        }
        if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
            headers['X-CSRF-Token'] = csrfToken;
        }

        if (body instanceof FormData) {
            // Let fetch set the multipart boundary for browser-compatible parsing.
        } else if (body !== undefined) {
            headers['Content-Type'] = 'application/json';
            body = JSON.stringify(body);
        }

        return fetch(`${baseUrl}/api${route}`, {
            method,
            headers,
            ...(body !== undefined ? { body } : {})
        });
    })();
}

function documentForm({
    bytes = Buffer.from('%PDF-1.7\nMediSupply verification test'),
    mimeType = 'application/pdf',
    filename = 'business-license.pdf'
} = {}) {
    const form = new FormData();
    form.append('document', new Blob([bytes], { type: mimeType }), filename);
    return form;
}

test('organization onboarding, private documents, and administrator review', async (t) => {
    const suffix = randomUUID();
    const users = {};
    const organizationIds = [];
    const productIds = [];
    const { server, baseUrl } = await startServer();

    t.after(async () => {
        await closeServer(server);
        const client = await dbPool.connect();
        try {
            await client.query('BEGIN');
            await client.query(
                `DELETE FROM audit_logs
                 WHERE organization_id = ANY($1::bigint[])
                    OR actor_user_id = ANY($2::bigint[])`,
                [organizationIds, Object.values(users).map((user) => user.id)]
            );
            await client.query(
                `DELETE FROM document_links
                 WHERE document_id IN (
                    SELECT id FROM documents WHERE owner_organization_id = ANY($1::bigint[])
                 )`,
                [organizationIds]
            );
            await client.query(
                'DELETE FROM documents WHERE owner_organization_id = ANY($1::bigint[])',
                [organizationIds]
            );
            await client.query(
                'DELETE FROM organization_verifications WHERE organization_id = ANY($1::bigint[])',
                [organizationIds]
            );
            await client.query(
                'DELETE FROM organization_members WHERE organization_id = ANY($1::bigint[])',
                [organizationIds]
            );
            await client.query(
                'DELETE FROM supplier_products WHERE supplier_organization_id = ANY($1::bigint[])',
                [organizationIds]
            );
            await client.query(
                'DELETE FROM organizations WHERE id = ANY($1::bigint[])',
                [organizationIds]
            );
            await client.query(
                'DELETE FROM products WHERE id = ANY($1::bigint[])',
                [productIds]
            );
            await client.query(
                'DELETE FROM users WHERE id = ANY($1::bigint[])',
                [Object.values(users).map((user) => user.id)]
            );
            await client.query('COMMIT');
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
            await dbPool.end();
            await rm(storageDirectory, { recursive: true, force: true });
        }
    });

    const client = await dbPool.connect();
    try {
        await client.query('BEGIN');

        for (const [name, platformRole] of [
            ['buyer', 'buyer'],
            ['supplier', 'supplier'],
            ['outsider', 'buyer'],
            ['admin', 'admin']
        ]) {
            const result = await client.query(
                `INSERT INTO users
                    (first_name, last_name, email, password_hash, platform_role, email_verified_at)
                 VALUES ($1, 'Verification Test', $2, 'test-hash', $3, CURRENT_TIMESTAMP)
                 RETURNING id`,
                [name, `${name}-${suffix}@example.test`, platformRole]
            );
            users[name] = { id: result.rows[0].id, platform_role: platformRole };
        }

        const createOrganization = async (name, owner, verificationRole) => {
            const result = await client.query(
                `INSERT INTO organizations (name, email, address)
                 VALUES ($1, $2, '123 Verification Street')
                 RETURNING id`,
                [`${name} ${suffix}`, `${name}-${suffix}@organization.example.test`]
            );
            const id = result.rows[0].id;
            organizationIds.push(id);
            await client.query(
                `INSERT INTO organization_members
                    (organization_id, user_id, membership_role, status)
                 VALUES ($1, $2, 'owner', 'active')`,
                [id, users[owner].id]
            );
            if (verificationRole) {
                await client.query(
                    `INSERT INTO organization_verifications (organization_id, role_type, status)
                     VALUES ($1, $2, 'pending')`,
                    [id, verificationRole]
                );
            }
            return id;
        };

        users.buyer.organizationId = await createOrganization(
            'Buyer applicant',
            'buyer',
            'buyer'
        );
        users.buyer.associationOrganizationId = await createOrganization(
            'Buyer capability target',
            'buyer',
            null
        );
        users.outsider.organizationId = await createOrganization(
            'Foreign buyer',
            'outsider',
            'buyer'
        );
        users.admin.organizationId = await createOrganization(
            'Administrator own organization',
            'admin',
            'buyer'
        );

        const product = await client.query(
            'INSERT INTO products (name) VALUES ($1) RETURNING id',
            [`Verification test product ${suffix}`]
        );
        productIds.push(product.rows[0].id);
        await client.query('COMMIT');
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }

    await t.test('authentication and active membership gate onboarding data', async () => {
        const unauthenticated = await makeRequest(baseUrl, '/organizations/mine');
        assert.equal(unauthenticated.status, 401);

        const mine = await makeRequest(baseUrl, '/organizations/mine', {
            user: users.buyer
        });
        assert.equal(mine.status, 200);
        assert.ok((await mine.json()).data.some(
            (organization) => organization.id === users.buyer.organizationId
        ));
    });

    await t.test('buyer and supplier onboarding create owner memberships and pending reviews', async () => {
        const buyerResponse = await makeRequest(baseUrl, '/organizations', {
            user: users.buyer,
            method: 'POST',
            body: {
                name: `New buyer ${suffix}`,
                email: `new-buyer-${suffix}@organization.example.test`,
                address: '456 Buyer Avenue'
            }
        });
        assert.equal(buyerResponse.status, 200);
        const buyerOrganization = await buyerResponse.json();
        users.buyer.createdOrganizationId = buyerOrganization.id;
        organizationIds.push(buyerOrganization.id);

        const supplierResponse = await makeRequest(baseUrl, '/suppliers', {
            user: users.supplier,
            method: 'POST',
            body: {
                name: `New supplier ${suffix}`,
                email: `new-supplier-${suffix}@organization.example.test`,
                address: '789 Supplier Avenue'
            }
        });
        assert.equal(supplierResponse.status, 201);
        const supplierBody = await supplierResponse.json();
        users.supplier.organizationId = supplierBody.data.id;
        organizationIds.push(supplierBody.data.id);

        const membershipRows = await dbPool.query(
            `SELECT organization_id, user_id, membership_role, status
             FROM organization_members
             WHERE organization_id = ANY($1::bigint[])`,
            [[buyerOrganization.id, supplierBody.data.id]]
        );
        assert.equal(membershipRows.rowCount, 2);
        assert.ok(membershipRows.rows.every(
            (membership) => membership.membership_role === 'owner' && membership.status === 'active'
        ));

        const verificationRows = await dbPool.query(
            `SELECT organization_id, role_type, status
             FROM organization_verifications
             WHERE organization_id = ANY($1::bigint[])`,
            [[buyerOrganization.id, supplierBody.data.id]]
        );
        assert.deepEqual(
            verificationRows.rows.map((row) => [row.organization_id, row.role_type, row.status]),
            [
                [buyerOrganization.id, 'buyer', 'pending'],
                [supplierBody.data.id, 'supplier', 'pending']
            ]
        );
    });

    await t.test('buyer capability association requires owner/admin membership', async () => {
        const own = await makeRequest(
            baseUrl,
            `/organizations/${users.buyer.associationOrganizationId}/verifications/buyer`,
            { user: users.buyer, method: 'POST' }
        );
        assert.equal(own.status, 201);

        const foreign = await makeRequest(
            baseUrl,
            `/organizations/${users.buyer.organizationId}/verifications/buyer`,
            { user: users.outsider, method: 'POST' }
        );
        assert.equal(foreign.status, 404);
    });

    await t.test('pending supplier verification blocks restricted listing operations', async () => {
        const response = await makeRequest(
            baseUrl,
            `/suppliers/${users.supplier.organizationId}/products`,
            {
                user: users.supplier,
                method: 'POST',
                body: { product_id: productIds[0] }
            }
        );
        assert.equal(response.status, 403);
    });

    await t.test('uploads validate MIME signatures and enforce the file-size limit', async () => {
        const invalidSignature = await makeRequest(
            baseUrl,
            `/organizations/${users.buyer.organizationId}/verifications/buyer/documents`,
            {
                user: users.buyer,
                method: 'POST',
                body: documentForm({ bytes: Buffer.from('not a PDF') })
            }
        );
        assert.equal(invalidSignature.status, 415);

        const tooLarge = await makeRequest(
            baseUrl,
            `/organizations/${users.buyer.organizationId}/verifications/buyer/documents`,
            {
                user: users.buyer,
                method: 'POST',
                body: documentForm({
                    bytes: Buffer.alloc(10 * 1024 * 1024 + 1, 0x41)
                })
            }
        );
        assert.equal(tooLarge.status, 413);

        const foreign = await makeRequest(
            baseUrl,
            `/organizations/${users.buyer.organizationId}/verifications/buyer/documents`,
            {
                user: users.outsider,
                method: 'POST',
                body: documentForm()
            }
        );
        assert.equal(foreign.status, 404);
    });

    await t.test('organization owners and administrators can access private documents only for authorized organizations', async () => {
        const uploaded = await makeRequest(
            baseUrl,
            `/organizations/${users.buyer.organizationId}/verifications/buyer/documents`,
            {
                user: users.buyer,
                method: 'POST',
                body: documentForm()
            }
        );
        assert.equal(uploaded.status, 201);
        const document = (await uploaded.json()).data;
        assert.equal(document.storage_key, undefined);
        users.buyer.documentId = document.id;

        const ownDocuments = await makeRequest(
            baseUrl,
            `/organizations/${users.buyer.organizationId}/verifications/buyer/documents`,
            { user: users.buyer }
        );
        assert.equal(ownDocuments.status, 200);
        assert.equal((await ownDocuments.json()).data.length, 1);

        const ownDetails = await makeRequest(
            baseUrl,
            `/organizations/${users.buyer.organizationId}/verifications/buyer`,
            { user: users.buyer }
        );
        assert.equal(ownDetails.status, 200);
        assert.equal((await ownDetails.json()).data.documents.length, 1);

        const foreignDocuments = await makeRequest(
            baseUrl,
            `/organizations/${users.buyer.organizationId}/verifications/buyer/documents`,
            { user: users.outsider }
        );
        assert.equal(foreignDocuments.status, 404);

        const adminDownload = await makeRequest(
            baseUrl,
            `/organizations/${users.buyer.organizationId}/verifications/buyer/documents/${document.id}/download`,
            { user: users.admin }
        );
        assert.equal(adminDownload.status, 200);
        assert.match(adminDownload.headers.get('content-disposition'), /^attachment;/);
        assert.equal(await adminDownload.text(), '%PDF-1.7\nMediSupply verification test');
    });

    await t.test('only administrators review applications, cannot self-review, and resubmission preserves audit history', async () => {
        const buyerQueue = await makeRequest(
            baseUrl,
            '/organizations/verifications/pending',
            { user: users.buyer }
        );
        assert.equal(buyerQueue.status, 403);

        const adminQueue = await makeRequest(
            baseUrl,
            '/organizations/verifications/pending',
            { user: users.admin }
        );
        assert.equal(adminQueue.status, 200);
        assert.ok((await adminQueue.json()).data.some(
            (application) => application.organization_id === users.buyer.organizationId
        ));

        const invalidRejection = await makeRequest(
            baseUrl,
            `/organizations/${users.buyer.organizationId}/verifications/buyer`,
            {
                user: users.admin,
                method: 'PATCH',
                body: { decision: 'rejected', reason: 'short' }
            }
        );
        assert.equal(invalidRejection.status, 400);

        const buyerReview = await makeRequest(
            baseUrl,
            `/organizations/${users.buyer.organizationId}/verifications/buyer`,
            {
                user: users.buyer,
                method: 'PATCH',
                body: { decision: 'approved' }
            }
        );
        assert.equal(buyerReview.status, 403);

        const selfReview = await makeRequest(
            baseUrl,
            `/organizations/${users.admin.organizationId}/verifications/buyer`,
            {
                user: users.admin,
                method: 'PATCH',
                body: { decision: 'approved' }
            }
        );
        assert.equal(selfReview.status, 403);

        const noDocumentApproval = await makeRequest(
            baseUrl,
              `/organizations/${users.buyer.createdOrganizationId}/verifications/buyer`,
            {
                user: users.admin,
                method: 'PATCH',
                body: { decision: 'approved' }
            }
        );
        assert.equal(noDocumentApproval.status, 409);

        const rejected = await makeRequest(
            baseUrl,
            `/organizations/${users.buyer.organizationId}/verifications/buyer`,
            {
                user: users.admin,
                method: 'PATCH',
                body: {
                    decision: 'rejected',
                    reason: 'Provide a clearer copy of the organization license.'
                }
            }
        );
        assert.equal(rejected.status, 200);

        const rejectedState = await dbPool.query(
            `SELECT status, reviewed_by, reviewed_at, rejection_reason
             FROM organization_verifications
             WHERE organization_id = $1 AND role_type = 'buyer'`,
            [users.buyer.organizationId]
        );
        assert.equal(rejectedState.rows[0].status, 'rejected');
        assert.equal(rejectedState.rows[0].reviewed_by, users.admin.id);
        assert.ok(rejectedState.rows[0].reviewed_at);
        assert.match(rejectedState.rows[0].rejection_reason, /clearer copy/);

        const resubmitted = await makeRequest(
            baseUrl,
            `/organizations/${users.buyer.organizationId}/verifications/buyer/documents`,
            {
                user: users.buyer,
                method: 'POST',
                body: documentForm({
                    filename: 'updated-license.pdf',
                    bytes: Buffer.from('%PDF-1.7\nUpdated verification document')
                })
            }
        );
        assert.equal(resubmitted.status, 201);

        const pendingState = await dbPool.query(
            `SELECT status, reviewed_by, reviewed_at, rejection_reason
             FROM organization_verifications
             WHERE organization_id = $1 AND role_type = 'buyer'`,
            [users.buyer.organizationId]
        );
        assert.equal(pendingState.rows[0].status, 'pending');
        assert.equal(pendingState.rows[0].reviewed_by, null);
        assert.equal(pendingState.rows[0].reviewed_at, null);
        assert.equal(pendingState.rows[0].rejection_reason, null);

        const approved = await makeRequest(
            baseUrl,
            `/organizations/${users.buyer.organizationId}/verifications/buyer`,
            {
                user: users.admin,
                method: 'PATCH',
                body: { decision: 'approved' }
            }
        );
        assert.equal(approved.status, 200);

        const approvedState = await dbPool.query(
            `SELECT status, reviewed_by, reviewed_at
             FROM organization_verifications
             WHERE organization_id = $1 AND role_type = 'buyer'`,
            [users.buyer.organizationId]
        );
        assert.equal(approvedState.rows[0].status, 'approved');
        assert.equal(approvedState.rows[0].reviewed_by, users.admin.id);
        assert.ok(approvedState.rows[0].reviewed_at);

        const history = await dbPool.query(
            `SELECT action, old_values, new_values
             FROM audit_logs
             WHERE organization_id = $1
               AND entity_type = 'organization_verification'
             ORDER BY id`,
            [users.buyer.organizationId]
        );
        assert.ok(history.rows.some((row) => row.action === 'organization_verification.rejected'));
        assert.ok(history.rows.some((row) => row.action === 'organization_verification.resubmitted'));
        assert.ok(history.rows.some((row) => row.action === 'organization_verification.approved'));
    });
});
