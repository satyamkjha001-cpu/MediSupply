import dbPool from '../../../config/database.js';

import {
    notFound,
    forbidden,
    conflict,
    badRequest
} from '../../../utils/error.utils.js';

import {
    createRfqQuery,
    createRfqItemQuery,
    getRfqByIdQuery,
    getOrganizationRfqsQuery,
    countOrganizationRfqsQuery,
    getSupplierRfqsQuery,
    countSupplierRfqsQuery
} from '../queries/rfq.queries.js';


// 1. CREATE RFQ SERVICE
export const createRfqService = async (organizationId, userId, rfqData) => {

    const client = await dbPool.connect();

    try {

        // Start transaction
        await client.query('BEGIN');

        const membership = await client.query(
            `SELECT membership_role
             FROM organization_members
             WHERE organization_id = $1
               AND user_id = $2
               AND status = 'active'
             LIMIT 1`,
            [organizationId, userId]
        );

        if (
            membership.rows.length === 0 ||
            !['owner', 'admin'].includes(membership.rows[0].membership_role)
        ) {
            throw notFound('Organization not found.');
        }

        const RfqData= [organizationId, userId, rfqData.title, rfqData.description ?? null, rfqData.visibility, rfqData.delivery_location ?? null, rfqData.currency, rfqData.submission_deadline];

        // Step 1: Insert RFQ
        const rfqResult = await client.query(createRfqQuery, RfqData);

        const rfq = rfqResult.rows[0];

        // Step 2: Insert RFQ items
        const items = [];
        for (const item of rfqData.items) {

            const itemResult = await client.query(createRfqItemQuery, [
                rfq.id,
                item.product_id ?? null,
                item.product_name ?? null,
                item.required_quantity,
                item.unit ?? null,
                item.specifications ?? null
            ]);

            items.push(itemResult.rows[0]);
        }

        await client.query(
            `INSERT INTO audit_logs (
                actor_user_id, organization_id, action,
                entity_type, entity_id, old_values, new_values
             )
             VALUES ($1, $2, 'rfq.created', 'rfq', $3, NULL, $4)`,
            [
                userId,
                organizationId,
                rfq.id,
                JSON.stringify({ ...rfq, items })
            ]
        );

        // Step 3: Commit transaction
        await client.query('COMMIT');

        // Step 4: Return created RFQ
        return {
            ...rfq,
            items
        };

    } catch (error) {

        // Rollback if any query fails
        try {
            await client.query('ROLLBACK');
        } catch (rollbackError) {
            error.rollbackError = rollbackError;
        }

        throw error;

    } finally {

        // Release database connection
        client.release();

    }

};


// 2. GET RFQ BY ID SERVICE
export const getRfqByIdService = async (rfqId, userId, platformRole) => {

    const result = await dbPool.query(getRfqByIdQuery, [rfqId]);

    if (result.rows.length === 0) {
        throw notFound('RFQ not found.');
    }

    const rfq = result.rows[0];

    if (platformRole === 'admin') {
        return rfq;
    }

    const buyerMembership = await dbPool.query(
        `SELECT membership_role
         FROM organization_members
         WHERE organization_id = $1
           AND user_id = $2
           AND status = 'active'
         LIMIT 1`,
        [rfq.buyer_organization_id, userId]
    );

    if (buyerMembership.rows.length > 0) {
        return rfq;
    }

    if (platformRole !== 'supplier') {
        throw notFound('RFQ not found.');
    }

    const supplierAccess = await dbPool.query(
        `SELECT 1
         FROM organization_members om
         JOIN organization_verifications ov
           ON ov.organization_id = om.organization_id
          AND ov.role_type = 'supplier'
         WHERE om.user_id = $1
           AND om.status = 'active'
           AND ov.status = 'approved'
           AND (
                $2::text = 'public'
                OR EXISTS (
                    SELECT 1
                    FROM rfq_invitations i
                    WHERE i.rfq_id = $3
                      AND i.supplier_organization_id = om.organization_id
                      AND i.status IN ('pending', 'accepted')
                )
           )
         LIMIT 1`,
        [userId, rfq.visibility, rfqId]
    );

    if (
        rfq.status === 'published' &&
        supplierAccess.rows.length > 0
    ) {
        return rfq;
    }

    throw notFound('RFQ not found.');
};


// 3. GET ORGANIZATION RFQS SERVICE

export const getOrganizationRfqsService = async ( organizationId, userId, filters = {} ) => {

    const membership = await dbPool.query(
        `SELECT membership_role
         FROM organization_members
         WHERE organization_id = $1
           AND user_id = $2
           AND status = 'active'
         LIMIT 1`,
        [organizationId, userId]
    );

    if (
        membership.rows.length === 0 ||
        !['owner', 'admin'].includes(membership.rows[0].membership_role)
    ) {
        throw notFound('Organization not found.');
    }

    // Pagination
    const page = Math.max( 1, Number.parseInt(filters.page, 10) || 1 );

    const limit = Math.min( 100, Math.max( 1, Number.parseInt(filters.limit, 10) || 10 ) );

    const offset = (page - 1) * limit;

    // Fetch RFQs and total count
    const [rfqResult, countResult] = await Promise.all([

        dbPool.query(getOrganizationRfqsQuery, [ organizationId, limit, offset ]),

        dbPool.query(countOrganizationRfqsQuery, [ organizationId  ])

    ]);

    const total = Number(countResult.rows[0].total);

    const totalPages = Math.ceil(total / limit);

    return {

        rfqs: rfqResult.rows,

        pagination: {
            page,
            limit,
            total,
            totalPages,
            hasNextPage: page < totalPages,
            hasPreviousPage: page > 1
        }

    };

};


// 4. Edit RFQ SERVICE
export const editRfqService = async (rfqId, userId, rfqData) => {

    const client = await dbPool.connect();

    try {
        await client.query('BEGIN');

        const rfqResult = await client.query(
            `SELECT *
             FROM rfqs
             WHERE id = $1
             FOR UPDATE`,
            [rfqId]
        );

        if (rfqResult.rows.length === 0) {
            throw notFound('RFQ not found.');
        }

        const rfq = rfqResult.rows[0];

        if (rfq.status !== 'draft') {
            throw conflict(
                `RFQs in ${rfq.status} status cannot be edited.`,
                'RFQ_STATUS_NOT_EDITABLE'
            );
        }

        const membership = await client.query(
            `SELECT membership_role
             FROM organization_members
             WHERE organization_id = $1
               AND user_id = $2
               AND status = 'active'
             LIMIT 1`,
            [rfq.buyer_organization_id, userId]
        );

        if (
            membership.rows.length === 0 ||
            !['owner', 'admin'].includes(membership.rows[0].membership_role)
        ) {
            throw notFound('RFQ not found.');
        }

        const updateResult = await client.query(
            `UPDATE rfqs
             SET title = $2,
                 description = $3,
                 visibility = $4,
                 delivery_location = $5,
                 currency = $6,
                 submission_deadline = $7,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $1
             RETURNING *`,
            [
                rfqId,
                rfqData.title,
                rfqData.description ?? null,
                rfqData.visibility,
                rfqData.delivery_location ?? null,
                rfqData.currency,
                rfqData.submission_deadline
            ]
        );

        await client.query('DELETE FROM rfq_items WHERE rfq_id = $1', [rfqId]);

        const items = [];
        for (const item of rfqData.items) {
            const itemResult = await client.query(
                `INSERT INTO rfq_items (
                    rfq_id,
                    product_id,
                    product_name,
                    required_quantity,
                    unit,
                    specifications
                 )
                 VALUES ($1, $2, $3, $4, $5, $6)
                 RETURNING *`,
                [
                    rfqId,
                    item.product_id ?? null,
                    item.product_name ?? null,
                    item.required_quantity,
                    item.unit ?? null,
                    item.specifications ?? null
                ]
            );
            items.push(itemResult.rows[0]);
        }

        await client.query(
            `INSERT INTO audit_logs (
                actor_user_id, organization_id, action,
                entity_type, entity_id, old_values, new_values
             )
             VALUES ($1, $2, 'rfq.edited', 'rfq', $3, $4, $5)`,
            [
                userId,
                rfq.buyer_organization_id,
                rfqId,
                JSON.stringify(rfq),
                JSON.stringify({ ...updateResult.rows[0], items })
            ]
        );

        await client.query('COMMIT');
        return { ...updateResult.rows[0], items };

    } catch (error) {

        // Rollback if any query fails
        try {
            await client.query('ROLLBACK');                         
        } catch (rollbackError) {
            error.rollbackError = rollbackError;
        }

        throw error;

    } finally {
        client.release();
    }
}

const requireRfqOwner = async (client, rfqId, userId) => {
    const result = await client.query(
        `SELECT r.*
         FROM rfqs r
         WHERE r.id = $1
         FOR UPDATE`,
        [rfqId]
    );

    if (result.rows.length === 0) {
        throw notFound('RFQ not found.');
    }

    const rfq = result.rows[0];
    const membership = await client.query(
        `SELECT membership_role
         FROM organization_members
         WHERE organization_id = $1
           AND user_id = $2
           AND status = 'active'
         LIMIT 1`,
        [rfq.buyer_organization_id, userId]
    );

    if (
        membership.rows.length === 0 ||
        !['owner', 'admin'].includes(membership.rows[0].membership_role)
    ) {
        throw notFound('RFQ not found.');
    }

    return rfq;
};

const recordRfqAudit = async (
    client,
    { actorUserId, organizationId, rfqId, action, oldValues, newValues }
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

export const publishRfqService = async (rfqId, userId) => {
    const client = await dbPool.connect();
    try {
        await client.query('BEGIN');
        const rfq = await requireRfqOwner(client, rfqId, userId);

        if (rfq.status !== 'draft') {
            throw conflict(
                `Only draft RFQs can be published. Current status: ${rfq.status}.`,
                'INVALID_RFQ_STATUS_TRANSITION'
            );
        }

        const itemCount = await client.query(
            'SELECT COUNT(*)::int AS count FROM rfq_items WHERE rfq_id = $1',
            [rfqId]
        );
        if (itemCount.rows[0].count < 1) {
            throw badRequest(
                'RFQ must contain at least one item before publication.',
                'RFQ_PUBLICATION_REQUIRES_ITEMS'
            );
        }

        if (
            rfq.submission_deadline &&
            new Date(rfq.submission_deadline).getTime() <= Date.now()
        ) {
            throw badRequest(
                'Submission deadline must be in the future before publication.',
                'RFQ_PUBLICATION_REQUIRES_FUTURE_DEADLINE'
            );
        }

        const result = await client.query(
            `UPDATE rfqs
             SET status = 'published',
                 published_at = CURRENT_TIMESTAMP,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $1
             RETURNING *`,
            [rfqId]
        );

        await recordRfqAudit(client, {
            actorUserId: userId,
            organizationId: rfq.buyer_organization_id,
            rfqId,
            action: 'rfq.published',
            oldValues: JSON.stringify(rfq),
            newValues: JSON.stringify(result.rows[0])
        });

        await client.query('COMMIT');
        return result.rows[0];
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
    } finally {
        client.release();
    }
};

export const closeRfqService = async (rfqId, userId) => {
    const client = await dbPool.connect();
    try {
        await client.query('BEGIN');
        const rfq = await requireRfqOwner(client, rfqId, userId);

        if (rfq.status !== 'published') {
            throw conflict(
                `Only published RFQs can be closed. Current status: ${rfq.status}.`,
                'INVALID_RFQ_STATUS_TRANSITION'
            );
        }

        const result = await client.query(
            `UPDATE rfqs
             SET status = 'closed',
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $1
             RETURNING *`,
            [rfqId]
        );

        await recordRfqAudit(client, {
            actorUserId: userId,
            organizationId: rfq.buyer_organization_id,
            rfqId,
            action: 'rfq.closed',
            oldValues: JSON.stringify(rfq),
            newValues: JSON.stringify(result.rows[0])
        });

        await client.query('COMMIT');
        return result.rows[0];
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
    } finally {
        client.release();
    }
};

export const cancelRfqService = async (rfqId, userId) => {
    const client = await dbPool.connect();
    try {
        await client.query('BEGIN');
        const rfq = await requireRfqOwner(client, rfqId, userId);

        if (!['draft', 'published'].includes(rfq.status)) {
            throw conflict(
                `RFQs in ${rfq.status} status cannot be cancelled.`,
                'INVALID_RFQ_STATUS_TRANSITION'
            );
        }

        const result = await client.query(
            `UPDATE rfqs
             SET status = 'cancelled',
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $1
             RETURNING *`,
            [rfqId]
        );

        await recordRfqAudit(client, {
            actorUserId: userId,
            organizationId: rfq.buyer_organization_id,
            rfqId,
            action: 'rfq.cancelled',
            oldValues: JSON.stringify(rfq),
            newValues: JSON.stringify(result.rows[0])
        });

        await client.query('COMMIT');
        return result.rows[0];
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
    } finally {
        client.release();
    }
};

export const getSupplierDiscoverableRfqsService = async (
    supplierOrganizationId,
    userId,
    platformRole,
    filters = {}
) => {
    if (platformRole !== 'supplier' && platformRole !== 'admin') {
        throw forbidden('Only suppliers can discover RFQs.');
    }

    if (platformRole !== 'admin') {
        const eligibility = await dbPool.query(
            `SELECT 1
             FROM organization_members om
             JOIN organization_verifications ov
               ON ov.organization_id = om.organization_id
              AND ov.role_type = 'supplier'
             WHERE om.organization_id = $1
               AND om.user_id = $2
               AND om.status = 'active'
               AND ov.status = 'approved'
             LIMIT 1`,
            [supplierOrganizationId, userId]
        );
        if (eligibility.rows.length === 0) {
            throw notFound('Supplier organization not found.');
        }
    }

    const page = Math.max(1, Number.parseInt(filters.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, Number.parseInt(filters.limit, 10) || 10));
    const offset = (page - 1) * limit;
    const search = (filters.search || '').trim();
    const location = (filters.location || '').trim();

    const [result, countResult] = await Promise.all([
        dbPool.query(getSupplierRfqsQuery, [
            supplierOrganizationId,
            search,
            location,
            limit,
            offset
        ]),
        dbPool.query(countSupplierRfqsQuery, [
            supplierOrganizationId,
            search,
            location
        ])
    ]);

    const total = Number(countResult.rows[0].count);
    const totalPages = Math.ceil(total / limit);

    return {
        rfqs: result.rows,
        pagination: {
            page,
            limit,
            total,
            totalPages,
            hasNextPage: page < totalPages,
            hasPreviousPage: page > 1
        }
    };
};

export const createRfqInvitationService = async (
    rfqId,
    supplierOrganizationId,
    invitedBy
) => {
    const client = await dbPool.connect();
    try {
        await client.query('BEGIN');
        const rfq = await requireRfqOwner(client, rfqId, invitedBy);

        if (rfq.visibility !== 'private') {
            throw badRequest(
                'Invitations are available only for private RFQs.',
                'RFQ_INVITATION_VISIBILITY_INVALID'
            );
        }

        if (!['draft', 'published'].includes(rfq.status)) {
            throw conflict(
                `Invitations cannot be created for an RFQ in ${rfq.status} status.`,
                'RFQ_INVITATION_STATUS_INVALID'
            );
        }

        if (supplierOrganizationId === rfq.buyer_organization_id) {
            throw badRequest(
                'The buyer organization cannot invite itself.',
                'INVALID_SUPPLIER_ORGANIZATION'
            );
        }

        const supplier = await client.query(
            `SELECT ov.status
             FROM organization_verifications ov
             WHERE ov.organization_id = $1
               AND ov.role_type = 'supplier'
             LIMIT 1`,
            [supplierOrganizationId]
        );
        if (
            supplier.rows.length === 0 ||
            supplier.rows[0].status !== 'approved'
        ) {
            throw badRequest(
                'An approved supplier organization is required.',
                'SUPPLIER_NOT_ELIGIBLE'
            );
        }

        const insert = await client.query(
            `INSERT INTO rfq_invitations (
                rfq_id, supplier_organization_id, invited_by
             )
             VALUES ($1, $2, $3)
             ON CONFLICT (rfq_id, supplier_organization_id) DO NOTHING
             RETURNING *`,
            [rfqId, supplierOrganizationId, invitedBy]
        );
        if (insert.rows.length === 0) {
            throw conflict(
                'This supplier is already invited to the RFQ.',
                'RFQ_INVITATION_EXISTS'
            );
        }

        await recordRfqAudit(client, {
            actorUserId: invitedBy,
            organizationId: rfq.buyer_organization_id,
            rfqId,
            action: 'rfq.supplier_invited',
            oldValues: null,
            newValues: JSON.stringify(insert.rows[0])
        });

        const recipients = await client.query(
            `SELECT DISTINCT om.user_id
             FROM organization_members om
             WHERE om.organization_id = $1
               AND om.status = 'active'`,
            [supplierOrganizationId]
        );
        for (const recipient of recipients.rows) {
            await client.query(
                `INSERT INTO notifications (
                    recipient_user_id, type, message, payload
                 )
                 VALUES ($1, 'rfq.invitation', $2, $3)`,
                [
                    recipient.user_id,
                    'You have been invited to view a private RFQ.',
                    JSON.stringify({
                        rfqId: String(rfqId),
                        supplierOrganizationId: String(supplierOrganizationId)
                    })
                ]
            );
        }

        await client.query('COMMIT');
        return insert.rows[0];
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
    } finally {
        client.release();
    }
};

export const getRfqInvitationsService = async (rfqId, userId, platformRole) => {
    const rfqResult = await dbPool.query(
        'SELECT * FROM rfqs WHERE id = $1',
        [rfqId]
    );
    if (rfqResult.rows.length === 0) {
        throw notFound('RFQ not found.');
    }
    const rfq = rfqResult.rows[0];

    if (platformRole !== 'admin') {
        const membership = await dbPool.query(
            `SELECT membership_role
             FROM organization_members
             WHERE organization_id = $1
               AND user_id = $2
               AND status = 'active'
             LIMIT 1`,
            [rfq.buyer_organization_id, userId]
        );
        if (
            membership.rows.length === 0 ||
            !['owner', 'admin'].includes(membership.rows[0].membership_role)
        ) {
            throw notFound('RFQ not found.');
        }
    }

    const result = await dbPool.query(
        `SELECT i.*, o.name AS supplier_organization_name
         FROM rfq_invitations i
         JOIN organizations o ON o.id = i.supplier_organization_id
         WHERE i.rfq_id = $1
         ORDER BY i.invited_at DESC`,
        [rfqId]
    );
    return result.rows;
};

export const getRfqActivityService = async (
    rfqId,
    userId,
    platformRole
) => {
    await getRfqByIdService(rfqId, userId, platformRole);
    const result = await dbPool.query(
        `SELECT id, actor_user_id, organization_id, action,
                entity_type, entity_id, old_values, new_values, created_at
         FROM audit_logs
         WHERE entity_type = 'rfq'
           AND entity_id = $1
         ORDER BY created_at ASC`,
        [rfqId]
    );
    return result.rows;
};

export const getNotificationsService = async (userId) => {
    const result = await dbPool.query(
        `SELECT id, type, message, payload, read_at, created_at
         FROM notifications
         WHERE recipient_user_id = $1
         ORDER BY created_at DESC`,
        [userId]
    );
    return result.rows;
};

export const markNotificationReadService = async (notificationId, userId) => {
    const result = await dbPool.query(
        `UPDATE notifications
         SET read_at = COALESCE(read_at, CURRENT_TIMESTAMP)
         WHERE id = $1
           AND recipient_user_id = $2
         RETURNING id, type, message, payload, read_at, created_at`,
        [notificationId, userId]
    );
    if (result.rows.length === 0) {
        throw notFound('Notification not found.');
    }
    return result.rows[0];
};

export const updateRfqInvitationService = async (
    rfqId,
    invitationId,
    status,
    userId
) => {
    if (!['accepted', 'declined'].includes(status)) {
        throw badRequest(
            'Invitation status must be accepted or declined.',
            'INVALID_RFQ_INVITATION_STATUS'
        );
    }

    const client = await dbPool.connect();
    try {
        await client.query('BEGIN');
        const invitation = await client.query(
            `SELECT i.*
             FROM rfq_invitations i
             WHERE i.id = $1
               AND i.rfq_id = $2
             FOR UPDATE`,
            [invitationId, rfqId]
        );
        if (invitation.rows.length === 0) {
            throw notFound('RFQ invitation not found.');
        }

        const row = invitation.rows[0];
        const membership = await client.query(
            `SELECT 1
             FROM organization_members
             WHERE organization_id = $1
               AND user_id = $2
               AND status = 'active'
             LIMIT 1`,
            [row.supplier_organization_id, userId]
        );
        if (membership.rows.length === 0) {
            throw notFound('RFQ invitation not found.');
        }

        if (row.status !== 'pending') {
            throw conflict(
                'This invitation has already been responded to.',
                'RFQ_INVITATION_ALREADY_RESPONDED'
            );
        }

        const result = await client.query(
            `UPDATE rfq_invitations
             SET status = $3,
                 responded_at = CURRENT_TIMESTAMP
             WHERE id = $1
               AND rfq_id = $2
             RETURNING *`,
            [invitationId, rfqId, status]
        );

        await recordRfqAudit(client, {
            actorUserId: userId,
            organizationId: row.supplier_organization_id,
            rfqId,
            action: `rfq.invitation_${status}`,
            oldValues: JSON.stringify(row),
            newValues: JSON.stringify(result.rows[0])
        });

        await client.query('COMMIT');
        return result.rows[0];
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        throw error;
    } finally {
        client.release();
    }
};
