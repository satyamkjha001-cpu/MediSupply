import { createHash, randomUUID } from 'node:crypto';

import dbPool from '../../../config/database.js';
import AppError from '../../../utils/app-error.js';
import { HTTP_STATUS } from '../../../utils/constants.js';
import { privateDocumentStorage } from './private-document-storage.js';
import { recordVerificationAudit } from './verification-audit.service.js';

const MAX_FILE_SIZE = 10 * 1024 * 1024;
// The declared file type can be faked, so the first bytes of the file must match.
const MIME_SIGNATURES = new Map([
    ['application/pdf', (buffer) => buffer.subarray(0, 5).toString() === '%PDF-'],
    ['image/jpeg', (buffer) => buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff],
    ['image/png', (buffer) => buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))]
]);

const badRequest = (message, code) =>
    new AppError(message, HTTP_STATUS.BAD_REQUEST, code);

const forbidden = (message = 'You do not have permission to perform this action.') =>
    new AppError(message, HTTP_STATUS.FORBIDDEN, 'FORBIDDEN');

const notFound = () =>
    new AppError('Organization verification not found.', HTTP_STATUS.NOT_FOUND, 'VERIFICATION_NOT_FOUND');

const conflict = (message, code = 'VERIFICATION_CONFLICT') =>
    new AppError(message, HTTP_STATUS.CONFLICT, code);

const isValidRoleType = (roleType) =>
    roleType === 'buyer' || roleType === 'supplier';

function assertRoleType(roleType) {
    if (!isValidRoleType(roleType)) {
        throw badRequest('Verification role must be buyer or supplier.', 'INVALID_VERIFICATION_ROLE');
    }
}

// Keeps only the file name, without folders or control characters. It is shown to
// users and never used as a storage path.
function sanitizeFilename(filename) {
    const leafName = String(filename ?? '').split(/[\\/]/).pop() ?? '';
    const sanitized = leafName
        .replace(/[\u0000-\u001f\u007f]/g, '')
        .trim()
        .slice(0, 255);

    return sanitized || 'verification-document';
}

function validateDocument(file) {
    if (!file || !Buffer.isBuffer(file.buffer)) {
        throw badRequest('A verification document is required.', 'DOCUMENT_REQUIRED');
    }

    if (file.buffer.length === 0 || file.buffer.length > MAX_FILE_SIZE) {
        throw new AppError(
            'Document must be between 1 byte and 10 MB.',
            file.buffer.length > MAX_FILE_SIZE
                ? HTTP_STATUS.PAYLOAD_TOO_LARGE
                : HTTP_STATUS.BAD_REQUEST,
            'INVALID_DOCUMENT_SIZE'
        );
    }

    const signatureMatches = MIME_SIGNATURES.get(file.mimetype);
    if (!signatureMatches || !signatureMatches(file.buffer)) {
        throw new AppError(
            'Upload a valid PDF, JPEG, or PNG verification document.',
            HTTP_STATUS.UNSUPPORTED_MEDIA_TYPE,
            'INVALID_DOCUMENT_TYPE'
        );
    }
}

// The query returns one row per verification; group them by organization.
export async function getMyOrganizationsService(userId) {
    const result = await dbPool.query(
        `SELECT
            o.id,
            o.name,
            o.email,
            o.phone,
            o.address,
            o.created_at,
            o.updated_at,
            om.membership_role,
            ov.id AS verification_id,
            ov.role_type,
            ov.status AS verification_status,
            ov.submitted_at,
            ov.reviewed_at,
            ov.rejection_reason,
            (
                SELECT COUNT(*)
                FROM document_links dl
                WHERE dl.entity_type = 'organization_verification'
                  AND dl.entity_id = ov.id
            ) AS document_count
         FROM organization_members om
         INNER JOIN organizations o ON o.id = om.organization_id
         LEFT JOIN organization_verifications ov ON ov.organization_id = o.id
         WHERE om.user_id = $1
           AND om.status = 'active'
         ORDER BY o.name, ov.role_type`,
        [userId]
    );

    const organizations = new Map();
    for (const row of result.rows) {
        let organization = organizations.get(String(row.id));
        if (!organization) {
            organization = {
                id: row.id,
                name: row.name,
                email: row.email,
                phone: row.phone,
                address: row.address,
                created_at: row.created_at,
                updated_at: row.updated_at,
                membership_role: row.membership_role,
                verifications: []
            };
            organizations.set(String(row.id), organization);
        }

        if (row.verification_id !== null) {
            organization.verifications.push({
                id: row.verification_id,
                role_type: row.role_type,
                status: row.verification_status,
                submitted_at: row.submitted_at,
                reviewed_at: row.reviewed_at,
                rejection_reason: row.rejection_reason,
                document_count: Number(row.document_count)
            });
        }
    }

    return [...organizations.values()];
}

export async function attachBuyerVerificationService(organizationId, userId) {
    const client = await dbPool.connect();

    try {
        await client.query('BEGIN');

        const organization = await client.query(
            'SELECT id FROM organizations WHERE id = $1 FOR UPDATE',
            [organizationId]
        );
        if (organization.rowCount === 0) {
            throw new AppError('Organization not found.', HTTP_STATUS.NOT_FOUND, 'ORGANIZATION_NOT_FOUND');
        }

        const membership = await client.query(
            `SELECT membership_role
             FROM organization_members
             WHERE organization_id = $1
               AND user_id = $2
               AND status = 'active'
             FOR UPDATE`,
            [organizationId, userId]
        );
        if (!['owner', 'admin'].includes(membership.rows[0]?.membership_role)) {
            throw new AppError('Organization not found.', HTTP_STATUS.NOT_FOUND, 'ORGANIZATION_NOT_FOUND');
        }

        const inserted = await client.query(
            `INSERT INTO organization_verifications (organization_id, role_type, status)
             VALUES ($1, 'buyer', 'pending')
             RETURNING id, organization_id, role_type, status, submitted_at`,
            [organizationId]
        );
        const verification = inserted.rows[0];

        await recordVerificationAudit(client, {
            actorUserId: userId,
            organizationId,
            verificationId: verification.id,
            action: 'organization_verification.submitted',
            newValues: {
                role_type: verification.role_type,
                status: verification.status
            }
        });

        await client.query('COMMIT');
        return verification;
    } catch (error) {
        await client.query('ROLLBACK');
        if (error.code === '23505') {
            throw conflict('This organization already has a buyer verification application.', 'VERIFICATION_ALREADY_EXISTS');
        }
        throw error;
    } finally {
        client.release();
    }
}

export async function getPendingVerificationsService() {
    const result = await dbPool.query(
        `SELECT
            ov.id AS verification_id,
            ov.organization_id,
            ov.role_type,
            ov.status,
            ov.submitted_at,
            o.name AS organization_name,
            o.email AS organization_email,
            o.phone AS organization_phone,
            o.address AS organization_address,
            (
                SELECT COUNT(*)
                FROM document_links dl
                WHERE dl.entity_type = 'organization_verification'
                  AND dl.entity_id = ov.id
            ) AS document_count
         FROM organization_verifications ov
         INNER JOIN organizations o ON o.id = ov.organization_id
         WHERE ov.status = 'pending'
         ORDER BY ov.submitted_at ASC NULLS FIRST, ov.id ASC`
    );

    return result.rows.map((row) => ({
        ...row,
        document_count: Number(row.document_count)
    }));
}

export async function getVerificationDetailsService(organizationId, roleType) {
    assertRoleType(roleType);

    const result = await dbPool.query(
        `SELECT
            ov.id AS verification_id,
            ov.organization_id,
            ov.role_type,
            ov.status,
            ov.submitted_at,
            ov.reviewed_at,
            ov.rejection_reason,
            o.name AS organization_name,
            o.email AS organization_email,
            o.phone AS organization_phone,
            o.address AS organization_address
         FROM organization_verifications ov
         INNER JOIN organizations o ON o.id = ov.organization_id
         WHERE ov.organization_id = $1 AND ov.role_type = $2
         LIMIT 1`,
        [organizationId, roleType]
    );
    if (result.rowCount === 0) throw notFound();

    return result.rows[0];
}

export async function getVerificationDocumentsService(organizationId, roleType) {
    assertRoleType(roleType);
    const result = await dbPool.query(
        `SELECT
            d.id,
            d.original_filename,
            d.mime_type,
            d.file_size,
            d.created_at,
            d.uploaded_by
         FROM organization_verifications ov
         INNER JOIN document_links dl
           ON dl.entity_type = 'organization_verification'
          AND dl.entity_id = ov.id
         INNER JOIN documents d ON d.id = dl.document_id
         WHERE ov.organization_id = $1
           AND ov.role_type = $2
         ORDER BY d.created_at ASC, d.id ASC`,
        [organizationId, roleType]
    );

    const verification = await dbPool.query(
        `SELECT id FROM organization_verifications
         WHERE organization_id = $1 AND role_type = $2`,
        [organizationId, roleType]
    );
    if (verification.rowCount === 0) throw notFound();

    return result.rows;
}

// Uploading to a rejected application sends it back to review. If anything fails
// after the file is written, the file is removed again.
export async function storeVerificationDocumentService({
    organizationId,
    roleType,
    userId,
    file
}) {
    assertRoleType(roleType);
    validateDocument(file);
    if (!privateDocumentStorage.isConfigured) {
        throw new AppError(
            'Private document storage is not configured for this environment.',
            HTTP_STATUS.SERVICE_UNAVAILABLE,
            'DOCUMENT_STORAGE_UNAVAILABLE'
        );
    }

    const storageKey = `${randomUUID()}.bin`;
    const checksum = createHash('sha256').update(file.buffer).digest('hex');
    const client = await dbPool.connect();
    let transactionStarted = false;
    let storageWriteAttempted = false;

    try {
        await client.query('BEGIN');
        transactionStarted = true;

        const membershipResult = await client.query(
            `SELECT membership_role
             FROM organization_members
             WHERE organization_id = $1
               AND user_id = $2
               AND status = 'active'
             FOR UPDATE`,
            [organizationId, userId]
        );
        if (!['owner', 'admin'].includes(membershipResult.rows[0]?.membership_role)) {
            throw new AppError(
                'Organization not found.',
                HTTP_STATUS.NOT_FOUND,
                'ORGANIZATION_NOT_FOUND'
            );
        }

        const verificationResult = await client.query(
            `SELECT id, organization_id, role_type, status, submitted_at,
                    reviewed_by, reviewed_at, rejection_reason
             FROM organization_verifications
             WHERE organization_id = $1 AND role_type = $2
             FOR UPDATE`,
            [organizationId, roleType]
        );
        const verification = verificationResult.rows[0];
        if (!verification) throw notFound();
        if (!['pending', 'rejected'].includes(verification.status)) {
            throw conflict('Documents can only be submitted for pending or rejected applications.', 'VERIFICATION_NOT_ACCEPTING_DOCUMENTS');
        }

        if (verification.status === 'rejected') {
            const reset = await client.query(
                `UPDATE organization_verifications
                 SET status = 'pending',
                     submitted_at = CURRENT_TIMESTAMP,
                     reviewed_by = NULL,
                     reviewed_at = NULL,
                     rejection_reason = NULL,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = $1
                 RETURNING status, submitted_at`,
                [verification.id]
            );
            await recordVerificationAudit(client, {
                actorUserId: userId,
                organizationId,
                verificationId: verification.id,
                action: 'organization_verification.resubmitted',
                oldValues: {
                    status: verification.status,
                    reviewed_by: verification.reviewed_by,
                    reviewed_at: verification.reviewed_at,
                    rejection_reason: verification.rejection_reason
                },
                newValues: {
                    status: reset.rows[0].status,
                    submitted_at: reset.rows[0].submitted_at
                }
            });
        }

        // Verification documents are stored outside the web root and never
        // receive a public URL; download access is checked on every request.
        storageWriteAttempted = true;
        await privateDocumentStorage.put(storageKey, file.buffer);

        const documentResult = await client.query(
            `INSERT INTO documents
                (owner_organization_id, uploaded_by, original_filename, storage_key, mime_type, file_size, checksum)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING id, original_filename, mime_type, file_size, created_at, uploaded_by`,
            [
                organizationId,
                userId,
                sanitizeFilename(file.originalname),
                storageKey,
                file.mimetype,
                file.buffer.length,
                checksum
            ]
        );
        const document = documentResult.rows[0];

        await client.query(
            `INSERT INTO document_links
                (document_id, entity_type, entity_id, access_level, linked_by)
             VALUES ($1, 'organization_verification', $2, 'restricted', $3)`,
            [document.id, verification.id, userId]
        );
        await recordVerificationAudit(client, {
            actorUserId: userId,
            organizationId,
            verificationId: verification.id,
            action: 'organization_verification.document_submitted',
            newValues: {
                document_id: document.id,
                mime_type: document.mime_type,
                file_size: document.file_size,
                checksum
            }
        });

        await client.query('COMMIT');
        transactionStarted = false;
        return document;
    } catch (error) {
        if (transactionStarted) await client.query('ROLLBACK');
        if (storageWriteAttempted) {
            try {
                await privateDocumentStorage.remove(storageKey);
            } catch (cleanupError) {
                console.error('Failed to remove an uncommitted verification document.', cleanupError);
            }
        }
        throw error;
    } finally {
        client.release();
    }
}

export async function getVerificationDocumentService({
    organizationId,
    roleType,
    documentId
}) {
    assertRoleType(roleType);
    const result = await dbPool.query(
        `SELECT d.id, d.original_filename, d.storage_key, d.mime_type, d.file_size
         FROM organization_verifications ov
         INNER JOIN document_links dl
           ON dl.entity_type = 'organization_verification'
          AND dl.entity_id = ov.id
         INNER JOIN documents d ON d.id = dl.document_id
         WHERE ov.organization_id = $1
           AND ov.role_type = $2
           AND d.id = $3
           AND d.owner_organization_id = ov.organization_id
         LIMIT 1`,
        [organizationId, roleType, documentId]
    );
    const document = result.rows[0];
    if (!document) {
        throw new AppError('Verification document not found.', HTTP_STATUS.NOT_FOUND, 'DOCUMENT_NOT_FOUND');
    }

    return {
        ...document,
        contents: await privateDocumentStorage.get(document.storage_key)
    };
}

// Approves or rejects a pending application. Administrators cannot review their
// own organization, and approval needs at least one document.
export async function reviewVerificationService({
    organizationId,
    roleType,
    reviewerId,
    decision,
    reason
}) {
    assertRoleType(roleType);
    const client = await dbPool.connect();

    try {
        await client.query('BEGIN');

        const organization = await client.query(
            'SELECT id FROM organizations WHERE id = $1 FOR UPDATE',
            [organizationId]
        );
        if (organization.rowCount === 0) throw notFound();

        const currentResult = await client.query(
            `SELECT id, organization_id, role_type, status, submitted_at,
                    reviewed_by, reviewed_at, rejection_reason
             FROM organization_verifications
             WHERE organization_id = $1 AND role_type = $2
             FOR UPDATE`,
            [organizationId, roleType]
        );
        const current = currentResult.rows[0];
        if (!current) throw notFound();

        const ownOrganization = await client.query(
            `SELECT 1 FROM organization_members
             WHERE organization_id = $1 AND user_id = $2
             LIMIT 1
             FOR UPDATE`,
            [organizationId, reviewerId]
        );
        if (ownOrganization.rowCount > 0) {
            throw forbidden('Administrators cannot review an organization they belong to.');
        }

        if (current.status !== 'pending') {
            throw conflict('Only pending applications can be reviewed.', 'VERIFICATION_NOT_PENDING');
        }

        if (decision === 'approved') {
            const documents = await client.query(
                `SELECT 1 FROM document_links
                 WHERE entity_type = 'organization_verification'
                   AND entity_id = $1
                 LIMIT 1`,
                [current.id]
            );
            if (documents.rowCount === 0) {
                throw conflict('At least one verification document is required before approval.', 'VERIFICATION_DOCUMENTS_REQUIRED');
            }
        }

        const updateResult = await client.query(
            `UPDATE organization_verifications
             SET status = $1,
                 reviewed_by = $2,
                 reviewed_at = CURRENT_TIMESTAMP,
                 rejection_reason = $3,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $4
             RETURNING id, organization_id, role_type, status, submitted_at,
                       reviewed_by, reviewed_at, rejection_reason`,
            [
                decision,
                reviewerId,
                decision === 'rejected' ? reason : null,
                current.id
            ]
        );
        const verification = updateResult.rows[0];

        // The verification row is the current state; audit rows retain each
        // decision and rejected-application resubmission as durable history.
        await recordVerificationAudit(client, {
            actorUserId: reviewerId,
            organizationId,
            verificationId: current.id,
            action: `organization_verification.${decision}`,
            oldValues: {
                status: current.status,
                reviewed_by: current.reviewed_by,
                reviewed_at: current.reviewed_at,
                rejection_reason: current.rejection_reason
            },
            newValues: {
                status: verification.status,
                reviewed_by: verification.reviewed_by,
                reviewed_at: verification.reviewed_at,
                rejection_reason: verification.rejection_reason
            }
        });

        await client.query('COMMIT');
        return verification;
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
}

export const verificationLimits = Object.freeze({
    maxFileSize: MAX_FILE_SIZE,
    acceptedMimeTypes: [...MIME_SIGNATURES.keys()]
});
