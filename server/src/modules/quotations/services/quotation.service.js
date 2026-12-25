// Quotations: what suppliers offer and how buyers decide.
//
// A supplier organization has one quotation per RFQ. Prices live in numbered
// versions: draft -> submitted -> withdrawn. Buyers never see drafts, and can
// decide only on the latest submitted version. Accepting it awards the RFQ and
// ends quoting.
//
// Writes run in a transaction and lock the RFQ row where its status matters.

import dbPool from '../../../config/database.js';
import {
    badRequest,
    conflict,
    forbidden,
    notFound
} from '../../../utils/error.utils.js';
import { createPurchaseOrder } from '../../purchase-orders/services/purchase-order.service.js';
import {
    findNewerVersionQuery,
    findSupplierQuotationByRfqQuery,
    getQuotationWithContextQuery,
    getQuotationVersionsQuery,
    getRfqQuotationsQuery,
    getRfqQuotationComparisonQuery
} from '../queries/quotation.queries.js';

// IDs are compared as text because pg returns bigint columns as strings.
const getRfqItems = async (client, rfqId) => {
    const result = await client.query(
        `SELECT id
         FROM rfq_items
         WHERE rfq_id = $1`,
        [rfqId]
    );
    return new Set(result.rows.map((row) => String(row.id)));
};

const normalizeOfferItems = (items) =>
    items.map((item) => ({
        rfq_item_id: item.rfq_item_id,
        offered_quantity: item.offered_quantity,
        unit_price: item.unit_price,
        currency: String(item.currency).trim().toUpperCase(),
        tax_percent: item.tax_percent ?? 0,
        lead_time_days: item.lead_time_days ?? null
    }));

// A date without a time covers that whole day (UTC). PostgreSQL alone would read
// it as midnight, when the day starts.
const normalizeValidUntil = (value) =>
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
        ? `${value}T23:59:59.999Z`
        : value;

const isExpired = (version) =>
    version.valid_until !== null && new Date(version.valid_until) < new Date();

// The database only checks that an RFQ item exists, not that it is part of this
// RFQ, so a supplier could otherwise price items of another one.
const validateOfferItemsBelongToRfq = async (client, rfqId, items) => {
    const rfqItemIds = await getRfqItems(client, rfqId);
    for (const item of items) {
        if (!rfqItemIds.has(String(item.rfq_item_id))) {
            throw badRequest(
                `RFQ item ${item.rfq_item_id} does not belong to this RFQ.`,
                'INVALID_RFQ_ITEM_ID'
            );
        }
    }
};

// Answers 404 rather than 403, so outsiders cannot learn which IDs exist.
const requireActiveSupplierMembership = async (
    client,
    supplierOrganizationId,
    userId
) => {
    const membership = await client.query(
        `SELECT 1
         FROM organization_members
         WHERE organization_id = $1
           AND user_id = $2
           AND status = 'active'
         LIMIT 1`,
        [supplierOrganizationId, userId]
    );
    if (membership.rows.length === 0) {
        throw notFound('Supplier organization not found.');
    }
};

const requireApprovedSupplierMembership = async (
    client,
    supplierOrganizationId,
    userId
) => {
    await requireActiveSupplierMembership(
        client,
        supplierOrganizationId,
        userId
    );
    const verification = await client.query(
        `SELECT status
         FROM organization_verifications
         WHERE organization_id = $1
           AND role_type = 'supplier'
         LIMIT 1`,
        [supplierOrganizationId]
    );
    if (
        verification.rows.length === 0 ||
        verification.rows[0].status !== 'approved'
    ) {
        throw forbidden('An approved supplier organization is required.');
    }
};

// Everything that must be true before a supplier may start a quotation. A private
// RFQ without an invitation looks the same as one that does not exist.
const checkSupplierEligibility = async (client, rfq, supplierOrganizationId, userId) => {
    await requireApprovedSupplierMembership(
        client,
        supplierOrganizationId,
        userId
    );
    if (String(rfq.buyer_organization_id) === String(supplierOrganizationId)) {
        throw forbidden('An organization cannot quote on its own RFQ.');
    }
    if (rfq.status !== 'published') {
        throw conflict(
            `Quotations can only be submitted for published RFQs. Current status: ${rfq.status}.`,
            'QUOTATION_RFQ_NOT_PUBLISHED'
        );
    }

    if (rfq.visibility === 'private') {
        const invitation = await client.query(
            `SELECT id
             FROM rfq_invitations
             WHERE rfq_id = $1
               AND supplier_organization_id = $2
               AND status IN ('pending', 'accepted')
             LIMIT 1`,
            [rfq.id, supplierOrganizationId]
        );
        if (invitation.rows.length === 0) {
            throw notFound('RFQ not found.');
        }
    }
};

// Checked again on every later action, because approval or an invitation can be
// lost after the quotation was created.
const requirePrivateRfqInvitationEligibility = async (
    client,
    quotation,
    supplierOrganizationId,
    userId
) => {
    await requireApprovedSupplierMembership(
        client,
        supplierOrganizationId,
        userId
    );
    if (quotation.rfq_visibility !== 'private') {
        return;
    }
    const invitation = await client.query(
        `SELECT id
         FROM rfq_invitations
         WHERE rfq_id = $1
           AND supplier_organization_id = $2
           AND status IN ('pending', 'accepted')
         LIMIT 1`,
        [quotation.rfq_id, supplierOrganizationId]
    );
    if (invitation.rows.length === 0) {
        throw notFound('RFQ not found.');
    }
};

// Locks the RFQ row and returns its current status. Callers must use this
// status: one read before the lock may be stale after a concurrent award.
const requireSubmissionDeadlineOpen = async (client, rfqId) => {
    const result = await client.query(
        `SELECT status,
                submission_deadline <= CURRENT_TIMESTAMP AS deadline_passed
         FROM rfqs
         WHERE id = $1
         FOR UPDATE`,
        [rfqId]
    );
    if (
        result.rows.length === 0 ||
        result.rows[0].deadline_passed
    ) {
        throw conflict(
            'The RFQ submission deadline has passed.',
            'QUOTATION_SUBMISSION_DEADLINE_PASSED'
        );
    }
    return result.rows[0].status;
};

// Runs on the caller's transaction, so an action and its audit entry are saved
// together or not at all. Entries hang off the RFQ to form one timeline.
const recordActivity = async (
    client,
    { actorUserId, organizationId, rfqId, action, oldValues = null, newValues }
) => {
    await client.query(
        `INSERT INTO audit_logs (
            actor_user_id, organization_id, action,
            entity_type, entity_id, old_values, new_values
         )
         VALUES ($1, $2, $3, 'rfq', $4, $5, $6)`,
        [
            actorUserId,
            organizationId,
            action,
            rfqId,
            oldValues,
            newValues
        ]
    );
};

// One notification per active member, so each person has their own read state.
const notifyOrganizationUsers = async (
    client,
    organizationId,
    type,
    message,
    payload
) => {
    const recipients = await client.query(
        `SELECT DISTINCT user_id
         FROM organization_members
         WHERE organization_id = $1
           AND status = 'active'`,
        [organizationId]
    );
    for (const recipient of recipients.rows) {
        await client.query(
            `INSERT INTO notifications (
                recipient_user_id, type, message, payload
             )
             VALUES ($1, $2, $3, $4)`,
            [
                recipient.user_id,
                type,
                message,
                JSON.stringify(payload)
            ]
        );
    }
};

// Also locks the RFQ row. Inside a transaction, this makes competing decisions
// and submissions on the same RFQ wait for each other.
const requireBuyerRfqOwner = async (client, rfqId, userId) => {
    const rfq = await client.query(
        `SELECT *
         FROM rfqs
         WHERE id = $1
         FOR UPDATE`,
        [rfqId]
    );
    if (rfq.rows.length === 0) {
        throw notFound('RFQ not found.');
    }
    const membership = await client.query(
        `SELECT membership_role
         FROM organization_members
         WHERE organization_id = $1
           AND user_id = $2
           AND status = 'active'
         LIMIT 1`,
        [rfq.rows[0].buyer_organization_id, userId]
    );
    if (
        membership.rows.length === 0 ||
        !['owner', 'admin'].includes(membership.rows[0].membership_role)
    ) {
        throw notFound('RFQ not found.');
    }
    return rfq.rows[0];
};

// Decides who may read a quotation: any admin, the supplier's members, or the
// buyer's owners and admins.
const getQuotationForUser = async (client, quotationId, userId, platformRole) => {
    const result = await client.query(
        getQuotationWithContextQuery,
        [quotationId]
    );
    if (result.rows.length === 0) {
        throw notFound('Quotation not found.');
    }
    const quotation = result.rows[0];

    if (platformRole === 'admin') return quotation;

    if (platformRole === 'supplier') {
        await requirePrivateRfqInvitationEligibility(
            client,
            quotation,
            quotation.supplier_organization_id,
            userId
        );
        return quotation;
    }

    if (platformRole === 'buyer') {
        const membership = await client.query(
            `SELECT membership_role
             FROM organization_members
             WHERE organization_id = $1
               AND user_id = $2
               AND status = 'active'
             LIMIT 1`,
            [quotation.buyer_organization_id, userId]
        );
        if (
            membership.rows.length === 0 ||
            !['owner', 'admin'].includes(membership.rows[0].membership_role)
        ) {
            throw notFound('Quotation not found.');
        }

        // A quotation that was never submitted is private to the supplier.
        const submitted = await client.query(
            `SELECT 1
             FROM quotation_versions
             WHERE quotation_id = $1
               AND status <> 'draft'
             LIMIT 1`,
            [quotationId]
        );
        if (submitted.rows.length === 0) {
            throw notFound('Quotation not found.');
        }
        return quotation;
    }

    throw forbidden();
};

// Buyers must never see the prices or notes of an unsubmitted draft.
const getVisibleVersions = async (client, quotationId, platformRole) => {
    const result = await client.query(getQuotationVersionsQuery, [quotationId]);
    return platformRole === 'buyer'
        ? result.rows.filter((version) => version.status !== 'draft')
        : result.rows;
};

// Creates the quotation with version 1 as a draft. The buyer is not told yet.
export const createQuotationService = async (
    rfqId,
    userId,
    supplierOrganizationId,
    data
) => {
    const client = await dbPool.connect();
    try {
        await client.query('BEGIN');

        const rfqResult = await client.query(
            'SELECT * FROM rfqs WHERE id = $1 FOR UPDATE',
            [rfqId]
        );
        if (rfqResult.rows.length === 0) {
            throw notFound('RFQ not found.');
        }
        const rfq = rfqResult.rows[0];
        await checkSupplierEligibility(
            client,
            rfq,
            supplierOrganizationId,
            userId
        );
        await requireSubmissionDeadlineOpen(client, rfqId);
        await validateOfferItemsBelongToRfq(client, rfqId, data.items);

        const quotationResult = await client.query(
            `INSERT INTO quotations (
                rfq_id, supplier_organization_id, created_by
             )
             VALUES ($1, $2, $3)
             ON CONFLICT (rfq_id, supplier_organization_id) DO NOTHING
             RETURNING *`,
            [rfqId, supplierOrganizationId, userId]
        );
        if (quotationResult.rows.length === 0) {
            throw conflict(
                'This supplier already has a quotation for the RFQ.',
                'QUOTATION_EXISTS'
            );
        }
        const quotation = quotationResult.rows[0];

        const versionResult = await client.query(
            `INSERT INTO quotation_versions (
                quotation_id, version_number, status, notes,
                valid_until, created_by
             )
             VALUES ($1, 1, 'draft', $2, $3, $4)
             RETURNING *`,
            [
                quotation.id,
                data.notes ?? null,
                normalizeValidUntil(data.valid_until) ?? null,
                userId
            ]
        );
        const version = versionResult.rows[0];

        const items = normalizeOfferItems(data.items);
        for (const item of items) {
            await client.query(
                `INSERT INTO quotation_items (
                    quotation_version_id, rfq_item_id, offered_quantity,
                    unit_price, currency, tax_percent, lead_time_days
                 )
                 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
                [
                    version.id,
                    item.rfq_item_id,
                    item.offered_quantity,
                    item.unit_price,
                    item.currency,
                    item.tax_percent,
                    item.lead_time_days
                ]
            );
        }

        await recordActivity(client, {
            actorUserId: userId,
            organizationId: supplierOrganizationId,
            rfqId,
            action: 'quotation.created',
            newValues: JSON.stringify({
                quotationId: quotation.id,
                versionId: version.id,
                versionNumber: version.version_number
            })
        });

        await client.query('COMMIT');
        return {
            ...quotation,
            latest_version: { ...version, items }
        };
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
    } finally {
        client.release();
    }
};

const getQuotationWithClient = async (
    client,
    quotationId,
    userId,
    platformRole
) => {
    const quotation = await getQuotationForUser(
        client,
        quotationId,
        userId,
        platformRole
    );
    const versions = await getVisibleVersions(client, quotationId, platformRole);
    return { ...quotation, versions };
};

export const getQuotationService = async (
    quotationId,
    userId,
    platformRole
) => {
    const client = await dbPool.connect();
    try {
        return await getQuotationWithClient(
            client,
            quotationId,
            userId,
            platformRole
        );
    } finally {
        client.release();
    }
};

// Lets the supplier pick up where they left off. Returns null if none exists.
export const getSupplierQuotationForRfqService = async (
    rfqId,
    userId,
    supplierOrganizationId
) => {
    const client = await dbPool.connect();
    try {
        await requireApprovedSupplierMembership(
            client,
            supplierOrganizationId,
            userId
        );
        const rfq = await client.query(
            'SELECT id, visibility FROM rfqs WHERE id = $1',
            [rfqId]
        );
        if (rfq.rows.length === 0) {
            throw notFound('RFQ not found.');
        }
        if (rfq.rows[0].visibility === 'private') {
            const invitation = await client.query(
                `SELECT id
                 FROM rfq_invitations
                 WHERE rfq_id = $1
                   AND supplier_organization_id = $2
                   AND status IN ('pending', 'accepted')
                 LIMIT 1`,
                [rfqId, supplierOrganizationId]
            );
            if (invitation.rows.length === 0) {
                throw notFound('RFQ not found.');
            }
        }
        const result = await client.query(
            findSupplierQuotationByRfqQuery,
            [rfqId, supplierOrganizationId]
        );
        if (result.rows.length === 0) {
            return null;
        }
        return await getQuotationWithClient(
            client,
            result.rows[0].id,
            userId,
            'supplier'
        );
    } finally {
        client.release();
    }
};

export const getQuotationVersionsService = async (
    quotationId,
    userId,
    platformRole
) => {
    const client = await dbPool.connect();
    try {
        await getQuotationForUser(
            client,
            quotationId,
            userId,
            platformRole
        );
        return await getVisibleVersions(client, quotationId, platformRole);
    } finally {
        client.release();
    }
};

// Edits a draft in place. The submitted items replace all existing ones.
export const patchQuotationVersionService = async (
    quotationId,
    versionId,
    userId,
    data
) => {
    const client = await dbPool.connect();
    try {
        await client.query('BEGIN');
        const context = await client.query(
            getQuotationWithContextQuery,
            [quotationId]
        );
        if (context.rows.length === 0) {
            throw notFound('Quotation not found.');
        }
        const quotation = context.rows[0];
        await requirePrivateRfqInvitationEligibility(
            client,
            quotation,
            quotation.supplier_organization_id,
            userId
        );
        quotation.rfq_status = await requireSubmissionDeadlineOpen(
            client,
            quotation.rfq_id
        );
        if (quotation.rfq_status !== 'published') {
            throw conflict(
                'Draft item offers can only be edited while the RFQ is published.',
                'QUOTATION_RFQ_NOT_PUBLISHED'
            );
        }

        const version = await client.query(
            `SELECT *
             FROM quotation_versions
             WHERE id = $1
               AND quotation_id = $2
             FOR UPDATE`,
            [versionId, quotationId]
        );
        if (version.rows.length === 0) {
            throw notFound('Quotation version not found.');
        }
        if (version.rows[0].status !== 'draft') {
            throw conflict(
                'Only draft quotation versions can be edited.',
                'QUOTATION_VERSION_NOT_DRAFT'
            );
        }

        await validateOfferItemsBelongToRfq(
            client,
            quotation.rfq_id,
            data.items
        );

        const update = await client.query(
            `UPDATE quotation_versions
             SET notes = $3,
                 valid_until = $4
             WHERE id = $1
               AND quotation_id = $2
             RETURNING *`,
            [
                versionId,
                quotationId,
                data.notes !== undefined ? data.notes : version.rows[0].notes,
                data.valid_until !== undefined
                    ? normalizeValidUntil(data.valid_until)
                    : version.rows[0].valid_until
            ]
        );
        await client.query(
            'DELETE FROM quotation_items WHERE quotation_version_id = $1',
            [versionId]
        );

        const items = normalizeOfferItems(data.items);
        for (const item of items) {
            await client.query(
                `INSERT INTO quotation_items (
                    quotation_version_id, rfq_item_id, offered_quantity,
                    unit_price, currency, tax_percent, lead_time_days
                 )
                 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
                [
                    versionId,
                    item.rfq_item_id,
                    item.offered_quantity,
                    item.unit_price,
                    item.currency,
                    item.tax_percent,
                    item.lead_time_days
                ]
            );
        }

        await recordActivity(client, {
            actorUserId: userId,
            organizationId: quotation.supplier_organization_id,
            rfqId: quotation.rfq_id,
            action: 'quotation.revised',
            oldValues: JSON.stringify(version.rows[0]),
            newValues: JSON.stringify({ ...update.rows[0], items })
        });

        await client.query('COMMIT');
        return { ...update.rows[0], items };
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
    } finally {
        client.release();
    }
};

// Starts a new draft version after submission. Submitted versions are never
// edited, so the buyer always has a record of what was offered. Anything the
// supplier leaves out is copied from the latest version.
export const createQuotationRevisionService = async (
    quotationId,
    userId,
    data
) => {
    const client = await dbPool.connect();
    try {
        await client.query('BEGIN');
        const context = await client.query(
            getQuotationWithContextQuery,
            [quotationId]
        );
        if (context.rows.length === 0) {
            throw notFound('Quotation not found.');
        }
        const quotation = context.rows[0];

        await requirePrivateRfqInvitationEligibility(
            client,
            quotation,
            quotation.supplier_organization_id,
            userId
        );
        quotation.rfq_status = await requireSubmissionDeadlineOpen(
            client,
            quotation.rfq_id
        );
        if (quotation.rfq_status !== 'published') {
            throw conflict(
                'Revisions can only be created while the RFQ is published.',
                'QUOTATION_RFQ_NOT_PUBLISHED'
            );
        }

        const activeAward = await client.query(
            `SELECT id
             FROM rfq_awards
             WHERE rfq_id = $1
               AND status = 'awarded'
             LIMIT 1
             FOR UPDATE`,
            [quotation.rfq_id]
        );
        if (activeAward.rows.length > 0) {
            throw conflict(
                'Cannot revise a quotation after the RFQ is awarded.',
                'QUOTATION_RFQ_AWARDED'
            );
        }

        const latest = await client.query(
            `SELECT *
             FROM quotation_versions
             WHERE quotation_id = $1
             ORDER BY version_number DESC
             LIMIT 1
             FOR UPDATE`,
            [quotationId]
        );
        if (
            latest.rows.length === 0 ||
            latest.rows[0].status === 'withdrawn'
        ) {
            throw conflict(
                'A new revision cannot be created from a withdrawn version.',
                'QUOTATION_REVISION_NOT_ALLOWED'
            );
        }

        const latestDecision = await client.query(
            `SELECT id
             FROM quotation_decisions
             WHERE quotation_version_id = $1
             LIMIT 1`,
            [latest.rows[0].id]
        );
        if (latestDecision.rows.length > 0) {
            throw conflict(
                'A decided quotation version cannot be revised.',
                'QUOTATION_VERSION_ALREADY_DECIDED'
            );
        }

        let items;
        if (data.items !== undefined) {
            await validateOfferItemsBelongToRfq(
                client,
                quotation.rfq_id,
                data.items
            );
            items = normalizeOfferItems(data.items);
        } else {
            const copied = await client.query(
                `SELECT rfq_item_id, offered_quantity, unit_price,
                        currency, tax_percent, lead_time_days
                 FROM quotation_items
                 WHERE quotation_version_id = $1
                 ORDER BY id ASC`,
                [latest.rows[0].id]
            );
            items = copied.rows.map((item) => ({
                ...item,
                currency: String(item.currency).trim()
            }));
        }
        if (items.length === 0) {
            throw badRequest(
                'A revision must contain at least one item.',
                'INVALID_QUOTATION_ITEMS'
            );
        }

        const version = await client.query(
            `INSERT INTO quotation_versions (
                quotation_id, version_number, status, notes,
                valid_until, created_by
             )
             VALUES (
                $1,
                (SELECT COALESCE(MAX(version_number), 0) + 1
                 FROM quotation_versions
                 WHERE quotation_id = $1),
                'draft',
                $2,
                $3,
                $4
             )
             RETURNING *`,
            [
                quotationId,
                data.notes !== undefined ? data.notes : latest.rows[0].notes,
                data.valid_until !== undefined
                    ? normalizeValidUntil(data.valid_until)
                    : latest.rows[0].valid_until,
                userId
            ]
        );

        for (const item of items) {
            await client.query(
                `INSERT INTO quotation_items (
                    quotation_version_id, rfq_item_id, offered_quantity,
                    unit_price, currency, tax_percent, lead_time_days
                 )
                 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
                [
                    version.rows[0].id,
                    item.rfq_item_id,
                    item.offered_quantity,
                    item.unit_price,
                    String(item.currency).trim().toUpperCase(),
                    item.tax_percent ?? 0,
                    item.lead_time_days ?? null
                ]
            );
        }

        await recordActivity(client, {
            actorUserId: userId,
            organizationId: quotation.supplier_organization_id,
            rfqId: quotation.rfq_id,
            action: 'quotation.revised',
            oldValues: JSON.stringify(latest.rows[0]),
            newValues: JSON.stringify({
                ...version.rows[0],
                items
            })
        });

        await client.query('COMMIT');
        return { ...version.rows[0], items };
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
    } finally {
        client.release();
    }
};

// Makes a draft visible to the buyer and notifies them.
export const submitQuotationVersionService = async (
    quotationId,
    versionId,
    userId
) => {
    const client = await dbPool.connect();
    try {
        await client.query('BEGIN');
        const context = await client.query(
            getQuotationWithContextQuery,
            [quotationId]
        );
        if (context.rows.length === 0) {
            throw notFound('Quotation not found.');
        }
        const quotation = context.rows[0];
        await requirePrivateRfqInvitationEligibility(
            client,
            quotation,
            quotation.supplier_organization_id,
            userId
        );
        quotation.rfq_status = await requireSubmissionDeadlineOpen(
            client,
            quotation.rfq_id
        );

        if (quotation.rfq_status !== 'published') {
            throw conflict(
                'Only published RFQs accept quotation submissions.',
                'QUOTATION_RFQ_NOT_PUBLISHED'
            );
        }

        const version = await client.query(
            `SELECT *
             FROM quotation_versions
             WHERE id = $1
               AND quotation_id = $2
             FOR UPDATE`,
            [versionId, quotationId]
        );
        if (version.rows.length === 0) {
            throw notFound('Quotation version not found.');
        }
        if (version.rows[0].status !== 'draft') {
            throw conflict(
                'Only draft quotation versions can be submitted.',
                'QUOTATION_VERSION_NOT_DRAFT'
            );
        }

        if (isExpired(version.rows[0])) {
            throw conflict(
                'The valid-until date has passed. Choose a later date before submitting.',
                'QUOTATION_EXPIRED'
            );
        }

        const itemCount = await client.query(
            `SELECT COUNT(*)::int AS count
             FROM quotation_items
             WHERE quotation_version_id = $1`,
            [versionId]
        );
        if (itemCount.rows[0].count < 1) {
            throw badRequest(
                'A submitted quotation must contain at least one item.',
                'QUOTATION_REQUIRES_ITEMS'
            );
        }

        const decision = await client.query(
            `SELECT id
             FROM quotation_decisions
             WHERE quotation_version_id = $1
             LIMIT 1`,
            [versionId]
        );
        if (decision.rows.length > 0) {
            throw conflict(
                'A decided quotation version cannot be submitted.',
                'QUOTATION_VERSION_ALREADY_DECIDED'
            );
        }

        const result = await client.query(
            `UPDATE quotation_versions
             SET status = 'submitted',
                 submitted_at = CURRENT_TIMESTAMP
             WHERE id = $1
               AND quotation_id = $2
             RETURNING *`,
            [versionId, quotationId]
        );

        await recordActivity(client, {
            actorUserId: userId,
            organizationId: quotation.supplier_organization_id,
            rfqId: quotation.rfq_id,
            action: 'quotation.submitted',
            oldValues: JSON.stringify(version.rows[0]),
            newValues: JSON.stringify(result.rows[0])
        });
        await notifyOrganizationUsers(
            client,
            quotation.buyer_organization_id,
            'quotation.submitted',
            'A supplier submitted a quotation.',
            { rfqId: String(quotation.rfq_id), quotationId: String(quotationId) }
        );

        await client.query('COMMIT');
        return result.rows[0];
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
    } finally {
        client.release();
    }
};

// Withdrawing the latest version withdraws the whole offer: the versions before
// it were replaced and cannot be accepted either.
export const withdrawQuotationVersionService = async (
    quotationId,
    versionId,
    userId
) => {
    const client = await dbPool.connect();
    try {
        await client.query('BEGIN');
        const context = await client.query(
            getQuotationWithContextQuery,
            [quotationId]
        );
        if (context.rows.length === 0) {
            throw notFound('Quotation not found.');
        }
        const quotation = context.rows[0];
        await requirePrivateRfqInvitationEligibility(
            client,
            quotation,
            quotation.supplier_organization_id,
            userId
        );

        if (quotation.rfq_status !== 'published') {
            throw conflict(
                'Submitted versions can only be withdrawn while the RFQ is published.',
                'QUOTATION_RFQ_NOT_PUBLISHED'
            );
        }

        const version = await client.query(
            `SELECT *
             FROM quotation_versions
             WHERE id = $1
               AND quotation_id = $2
             FOR UPDATE`,
            [versionId, quotationId]
        );
        if (version.rows.length === 0) {
            throw notFound('Quotation version not found.');
        }
        if (version.rows[0].status !== 'submitted') {
            throw conflict(
                'Only submitted quotation versions can be withdrawn.',
                'QUOTATION_VERSION_NOT_SUBMITTED'
            );
        }

        const activeAward = await client.query(
            `SELECT id
             FROM rfq_awards
             WHERE rfq_id = $1
               AND status = 'awarded'
             LIMIT 1
             FOR UPDATE`,
            [quotation.rfq_id]
        );
        if (activeAward.rows.length > 0) {
            throw conflict(
                'An awarded quotation cannot be withdrawn.',
                'QUOTATION_VERSION_AWARDED'
            );
        }

        const decision = await client.query(
            `SELECT id
             FROM quotation_decisions
             WHERE quotation_version_id = $1
             LIMIT 1`,
            [versionId]
        );
        if (decision.rows.length > 0) {
            throw conflict(
                'A decided quotation version cannot be withdrawn.',
                'QUOTATION_VERSION_ALREADY_DECIDED'
            );
        }

        const result = await client.query(
            `UPDATE quotation_versions
             SET status = 'withdrawn'
             WHERE id = $1
               AND quotation_id = $2
             RETURNING *`,
            [versionId, quotationId]
        );

        await recordActivity(client, {
            actorUserId: userId,
            organizationId: quotation.supplier_organization_id,
            rfqId: quotation.rfq_id,
            action: 'quotation.withdrawn',
            oldValues: JSON.stringify(version.rows[0]),
            newValues: JSON.stringify(result.rows[0])
        });
        await notifyOrganizationUsers(
            client,
            quotation.buyer_organization_id,
            'quotation.withdrawn',
            'A supplier withdrew a submitted quotation.',
            { rfqId: String(quotation.rfq_id), quotationId: String(quotationId) }
        );

        await client.query('COMMIT');
        return result.rows[0];
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
    } finally {
        client.release();
    }
};

// One row per supplier with its latest version that is not a draft.
export const listRfqQuotationsService = async (
    rfqId,
    userId
) => {
    const client = await dbPool.connect();
    try {
        await requireBuyerRfqOwner(client, rfqId, userId);
        const result = await client.query(
            getRfqQuotationsQuery,
            [rfqId]
        );
        return result.rows;
    } finally {
        client.release();
    }
};

// Each supplier's current offer, cheapest first.
export const compareRfqQuotationsService = async (
    rfqId,
    userId
) => {
    const client = await dbPool.connect();
    try {
        await requireBuyerRfqOwner(client, rfqId, userId);
        const result = await client.query(
            getRfqQuotationComparisonQuery,
            [rfqId]
        );
        return result.rows;
    } finally {
        client.release();
    }
};

// Loads and locks the version a buyer wants to decide on. It must be the
// supplier's current offer: submitted, and not replaced by a later version. The
// caller holds the RFQ lock, so no new version can be submitted in between.
const getDecidableVersion = async (client, quotationId, versionId) => {
    const result = await client.query(
        `SELECT qv.*, q.rfq_id, q.supplier_organization_id
         FROM quotation_versions qv
         JOIN quotations q ON q.id = qv.quotation_id
         WHERE qv.id = $1
           AND qv.quotation_id = $2
         FOR UPDATE`,
        [versionId, quotationId]
    );
    if (result.rows.length === 0) {
        throw notFound('Quotation version not found.');
    }
    if (result.rows[0].status !== 'submitted') {
        throw conflict(
            'Only submitted quotation versions can be decided.',
            'QUOTATION_VERSION_NOT_SUBMITTED'
        );
    }

    const newer = await client.query(
        findNewerVersionQuery,
        [quotationId, result.rows[0].version_number]
    );
    if (newer.rows.length > 0) {
        throw conflict(
            'The supplier has replaced or withdrawn this offer. Only their latest quotation can be decided.',
            'QUOTATION_VERSION_NOT_LATEST'
        );
    }
    return result.rows[0];
};

// Records the decision, awards the RFQ, creates the purchase order and notifies
// the supplier in a single transaction. The RFQ lock and a unique index allow only one active award.
export const acceptQuotationVersionService = async (
    rfqId,
    quotationId,
    versionId,
    userId,
    reason
) => {
    const client = await dbPool.connect();
    try {
        await client.query('BEGIN');
        const rfq = await requireBuyerRfqOwner(client, rfqId, userId);
        if (rfq.status !== 'published') {
            throw conflict(
                `Only published RFQs can accept quotations. Current status: ${rfq.status}.`,
                'QUOTATION_RFQ_NOT_PUBLISHED'
            );
        }

        const quotation = await client.query(
            `SELECT *
             FROM quotations
             WHERE id = $1
               AND rfq_id = $2
             FOR UPDATE`,
            [quotationId, rfqId]
        );
        if (quotation.rows.length === 0) {
            throw notFound('Quotation not found.');
        }

        const version = await getDecidableVersion(
            client,
            quotationId,
            versionId
        );
        if (version.rfq_id !== rfq.id) {
            throw notFound('Quotation version not found.');
        }

        const existingDecision = await client.query(
            `SELECT id
             FROM quotation_decisions
             WHERE quotation_version_id = $1
             LIMIT 1
             FOR UPDATE`,
            [versionId]
        );
        if (existingDecision.rows.length > 0) {
            throw conflict(
                'This quotation version has already been decided.',
                'QUOTATION_VERSION_ALREADY_DECIDED'
            );
        }

        const existingAward = await client.query(
            `SELECT id
             FROM rfq_awards
             WHERE rfq_id = $1
               AND status = 'awarded'
             LIMIT 1
             FOR UPDATE`,
            [rfqId]
        );
        if (existingAward.rows.length > 0) {
            throw conflict(
                'This RFQ already has an active award.',
                'RFQ_ALREADY_AWARDED'
            );
        }

        // Rejecting stays possible. Only accepting would commit to an old price.
        if (isExpired(version)) {
            throw conflict(
                'This quotation has expired. Ask the supplier to submit a new version.',
                'QUOTATION_EXPIRED'
            );
        }

        const decision = await client.query(
            `INSERT INTO quotation_decisions (
                quotation_id, quotation_version_id, rfq_id,
                decided_by, decision, reason
             )
             VALUES ($1, $2, $3, $4, 'accepted', $5)
             RETURNING *`,
            [quotationId, versionId, rfqId, userId, reason ?? null]
        );

        const award = await client.query(
            `INSERT INTO rfq_awards (
                rfq_id, quotation_version_id, awarded_by, status
             )
             VALUES ($1, $2, $3, 'awarded')
             RETURNING *`,
            [rfqId, versionId, userId]
        );

        await client.query(
            `UPDATE rfqs
             SET status = 'awarded',
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $1`,
            [rfqId]
        );

        await recordActivity(client, {
            actorUserId: userId,
            organizationId: rfq.buyer_organization_id,
            rfqId,
            action: 'quotation.accepted',
            oldValues: JSON.stringify(version),
            newValues: JSON.stringify(decision.rows[0])
        });

        const purchaseOrder = await createPurchaseOrder(
            client,
            award.rows[0].id
        );
        await recordActivity(client, {
            actorUserId: userId,
            organizationId: rfq.buyer_organization_id,
            rfqId,
            action: 'purchase_order.created',
            newValues: JSON.stringify({
                id: purchaseOrder.id,
                order_number: purchaseOrder.order_number
            })
        });
        await notifyOrganizationUsers(
            client,
            version.supplier_organization_id,
            'quotation.accepted',
            `Your quotation was accepted. Purchase order ${purchaseOrder.order_number} was created.`,
            {
                rfqId: String(rfqId),
                quotationId: String(quotationId),
                purchaseOrderId: String(purchaseOrder.id)
            }
        );

        await client.query('COMMIT');
        return {
            decision: decision.rows[0],
            award: award.rows[0],
            purchase_order: purchaseOrder
        };
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
    } finally {
        client.release();
    }
};

// Rejects one version. The RFQ stays open for other quotations.
export const rejectQuotationVersionService = async (
    rfqId,
    quotationId,
    versionId,
    userId,
    reason
) => {
    const client = await dbPool.connect();
    try {
        await client.query('BEGIN');
        const rfq = await requireBuyerRfqOwner(client, rfqId, userId);
        if (rfq.status !== 'published') {
            throw conflict(
                `Only published RFQs can reject quotations. Current status: ${rfq.status}.`,
                'QUOTATION_RFQ_NOT_PUBLISHED'
            );
        }

        const quotation = await client.query(
            `SELECT *
             FROM quotations
             WHERE id = $1
               AND rfq_id = $2
             FOR UPDATE`,
            [quotationId, rfqId]
        );
        if (quotation.rows.length === 0) {
            throw notFound('Quotation not found.');
        }

        const version = await getDecidableVersion(
            client,
            quotationId,
            versionId
        );
        if (version.rfq_id !== rfq.id) {
            throw notFound('Quotation version not found.');
        }

        const existingDecision = await client.query(
            `SELECT id
             FROM quotation_decisions
             WHERE quotation_version_id = $1
             LIMIT 1
             FOR UPDATE`,
            [versionId]
        );
        if (existingDecision.rows.length > 0) {
            throw conflict(
                'This quotation version has already been decided.',
                'QUOTATION_VERSION_ALREADY_DECIDED'
            );
        }

        const decision = await client.query(
            `INSERT INTO quotation_decisions (
                quotation_id, quotation_version_id, rfq_id,
                decided_by, decision, reason
             )
             VALUES ($1, $2, $3, $4, 'rejected', $5)
             RETURNING *`,
            [quotationId, versionId, rfqId, userId, reason ?? null]
        );

        await recordActivity(client, {
            actorUserId: userId,
            organizationId: rfq.buyer_organization_id,
            rfqId,
            action: 'quotation.rejected',
            oldValues: JSON.stringify(version),
            newValues: JSON.stringify(decision.rows[0])
        });
        await notifyOrganizationUsers(
            client,
            version.supplier_organization_id,
            'quotation.rejected',
            'Your submitted quotation was rejected.',
            { rfqId: String(rfqId), quotationId: String(quotationId) }
        );

        await client.query('COMMIT');
        return decision.rows[0];
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
    } finally {
        client.release();
    }
};

export const getRfqQuotationDecisionsService = async (
    rfqId,
    userId
) => {
    const client = await dbPool.connect();
    try {
        await requireBuyerRfqOwner(client, rfqId, userId);
        const result = await client.query(
            `SELECT *
             FROM quotation_decisions
             WHERE rfq_id = $1
             ORDER BY decided_at ASC`,
            [rfqId]
        );
        return result.rows;
    } finally {
        client.release();
    }
};
