// Pass the transaction client, so the entry is saved only if the change is.

export async function recordVerificationAudit(client, {
    actorUserId,
    organizationId,
    verificationId,
    action,
    oldValues = null,
    newValues
}) {
    await client.query(
        `INSERT INTO audit_logs
            (actor_user_id, organization_id, action, entity_type, entity_id, old_values, new_values)
         VALUES ($1, $2, $3, 'organization_verification', $4, $5, $6)`,
        [
            actorUserId,
            organizationId,
            action,
            verificationId,
            oldValues,
            newValues
        ]
    );
}
