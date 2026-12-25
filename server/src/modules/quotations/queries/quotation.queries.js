// The quotation with the RFQ details needed for permission checks.
export const getQuotationWithContextQuery = `
    SELECT
        q.*,
        r.status AS rfq_status,
        r.visibility AS rfq_visibility,
        r.buyer_organization_id,
        r.title AS rfq_title,
        o.name AS supplier_organization_name
    FROM quotations q
    JOIN rfqs r ON r.id = q.rfq_id
    JOIN organizations o ON o.id = q.supplier_organization_id
    WHERE q.id = $1
`;

export const findSupplierQuotationByRfqQuery = `
    SELECT id
    FROM quotations
    WHERE rfq_id = $1
      AND supplier_organization_id = $2
`;

// All versions, oldest first, each with the buyer's decision (or null) and its
// items as a JSON array. The decision reason is left out, because buyers are not
// told that suppliers would see it. Includes
// drafts: callers must filter them out for buyers.
export const getQuotationVersionsQuery = `
    SELECT
        qv.*,
        (
            SELECT qd.decision
            FROM quotation_decisions qd
            WHERE qd.quotation_version_id = qv.id
        ) AS decision,
        COALESCE(
            json_agg(
                json_build_object(
                    'id', qi.id,
                    'quotation_version_id', qi.quotation_version_id,
                    'rfq_item_id', qi.rfq_item_id,
                    'offered_quantity', qi.offered_quantity,
                    'unit_price', qi.unit_price,
                    'currency', qi.currency,
                    'tax_percent', qi.tax_percent,
                    'lead_time_days', qi.lead_time_days,
                    'created_at', qi.created_at
                )
                ORDER BY qi.id
            ) FILTER (WHERE qi.id IS NOT NULL),
            '[]'::json
        ) AS items
    FROM quotation_versions qv
    LEFT JOIN quotation_items qi ON qi.quotation_version_id = qv.id
    WHERE qv.quotation_id = $1
    GROUP BY qv.id
    ORDER BY qv.version_number ASC
`;

// For buyers: excludes drafts and quotations that were never submitted.
export const getRfqQuotationsQuery = `
    SELECT
        q.id,
        q.rfq_id,
        q.supplier_organization_id,
        o.name AS supplier_organization_name,
        q.created_by,
        q.created_at,
        (
            SELECT json_build_object(
                'id', qv.id,
                'quotation_id', qv.quotation_id,
                'version_number', qv.version_number,
                'status', qv.status,
                'notes', qv.notes,
                'valid_until', qv.valid_until,
                'submitted_at', qv.submitted_at,
                'created_by', qv.created_by,
                'created_at', qv.created_at
            )
            FROM quotation_versions qv
            WHERE qv.quotation_id = q.id
              AND qv.status <> 'draft'
            ORDER BY qv.version_number DESC
            LIMIT 1
        ) AS latest_version
    FROM quotations q
    JOIN organizations o ON o.id = q.supplier_organization_id
    WHERE q.rfq_id = $1
      AND EXISTS (
          SELECT 1
          FROM quotation_versions qv
          WHERE qv.quotation_id = q.id
            AND qv.status <> 'draft'
      )
    ORDER BY q.created_at DESC
`;

// Finds a later submitted or withdrawn version of the same quotation.
export const findNewerVersionQuery = `
    SELECT 1
    FROM quotation_versions
    WHERE quotation_id = $1
      AND version_number > $2
      AND status <> 'draft'
    LIMIT 1
`;

// Only offers a buyer can still accept: each supplier's latest version, and only
// while it is submitted. An unsent draft does not replace the version before it.
// estimated_total leaves out tax and does not convert currencies.
export const getRfqQuotationComparisonQuery = `
    SELECT
        q.id AS quotation_id,
        q.supplier_organization_id,
        o.name AS supplier_organization_name,
        qv.id AS version_id,
        qv.version_number,
        qv.status AS version_status,
        qv.notes,
        qv.valid_until,
        qv.submitted_at,
        COALESCE(SUM(qi.offered_quantity * qi.unit_price), 0) AS estimated_total,
        COUNT(qi.id)::int AS offered_item_count
    FROM quotations q
    JOIN organizations o ON o.id = q.supplier_organization_id
    JOIN quotation_versions qv ON qv.quotation_id = q.id
    LEFT JOIN quotation_items qi ON qi.quotation_version_id = qv.id
    WHERE q.rfq_id = $1
      AND qv.status = 'submitted'
      AND NOT EXISTS (
          SELECT 1
          FROM quotation_versions newer
          WHERE newer.quotation_id = qv.quotation_id
            AND newer.version_number > qv.version_number
            AND newer.status <> 'draft'
      )
    GROUP BY q.id, q.supplier_organization_id, o.name,
             qv.id, qv.version_number, qv.status, qv.notes,
             qv.valid_until, qv.submitted_at
    ORDER BY estimated_total ASC, qv.submitted_at ASC
`;
