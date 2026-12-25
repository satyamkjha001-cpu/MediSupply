// Who may see an order. $1 is the user ID and $2 the platform role: any admin,
// the buyer's owners and admins, or active members of the approved supplier.
// Used by every read, so the list, its count and the detail page always agree.
const VISIBLE_TO_USER = `(
    $2::text = 'admin'
    OR ($2::text = 'buyer' AND EXISTS (
        SELECT 1
        FROM organization_members om
        WHERE om.organization_id = po.buyer_organization_id
          AND om.user_id = $1
          AND om.status = 'active'
          AND om.membership_role IN ('owner', 'admin')
    ))
    OR ($2::text = 'supplier' AND EXISTS (
        SELECT 1
        FROM organization_members om
        JOIN organization_verifications ov
          ON ov.organization_id = om.organization_id
         AND ov.role_type = 'supplier'
         AND ov.status = 'approved'
        WHERE om.organization_id = po.supplier_organization_id
          AND om.user_id = $1
          AND om.status = 'active'
    ))
)`;

// Tax is rounded per line, so the lines always add up to the totals. Amounts are
// text, because JavaScript numbers cannot hold every numeric value exactly.
const ORDER_SELECT = `
    SELECT
        po.*,
        ra.rfq_id,
        r.title AS rfq_title,
        qv.quotation_id,
        qv.version_number AS quotation_version_number,
        buyer.name AS buyer_organization_name,
        supplier.name AS supplier_organization_name,
        (
            SELECT json_agg(
                json_build_object(
                    'currency', t.currency,
                    'subtotal', t.subtotal::text,
                    'tax', t.tax::text,
                    'total', (t.subtotal + t.tax)::text
                )
                ORDER BY t.currency
            )
            FROM (
                SELECT
                    i.currency,
                    SUM(ROUND(i.quantity * i.unit_price, 2)) AS subtotal,
                    SUM(ROUND(i.quantity * i.unit_price * i.tax_percent / 100, 2)) AS tax
                FROM purchase_order_items i
                WHERE i.purchase_order_id = po.id
                GROUP BY i.currency
            ) t
        ) AS totals
    FROM purchase_orders po
    JOIN rfq_awards ra ON ra.id = po.rfq_award_id
    JOIN rfqs r ON r.id = ra.rfq_id
    JOIN quotation_versions qv ON qv.id = ra.quotation_version_id
    JOIN organizations buyer ON buyer.id = po.buyer_organization_id
    JOIN organizations supplier ON supplier.id = po.supplier_organization_id
`;

export const listPurchaseOrdersQuery = `
    ${ORDER_SELECT}
    WHERE ${VISIBLE_TO_USER}
    ORDER BY po.created_at DESC, po.id DESC
    LIMIT $3
    OFFSET $4
`;

export const countPurchaseOrdersQuery = `
    SELECT COUNT(*) AS total
    FROM purchase_orders po
    WHERE ${VISIBLE_TO_USER}
`;

export const getPurchaseOrderQuery = `
    ${ORDER_SELECT}
    WHERE po.id = $3
      AND ${VISIBLE_TO_USER}
`;

export const getPurchaseOrderItemsQuery = `
    SELECT
        id,
        product_name,
        unit,
        specifications,
        quantity,
        unit_price,
        currency,
        tax_percent,
        lead_time_days,
        ROUND(quantity * unit_price, 2) AS line_subtotal
    FROM purchase_order_items
    WHERE purchase_order_id = $1
    ORDER BY id
`;

// Copies the parties and terms from the award, the RFQ and the accepted version.
export const insertPurchaseOrderQuery = `
    INSERT INTO purchase_orders (
        rfq_award_id, buyer_organization_id, supplier_organization_id,
        created_by, delivery_location, notes
    )
    SELECT
        ra.id, r.buyer_organization_id, q.supplier_organization_id,
        ra.awarded_by, r.delivery_location, qv.notes
    FROM rfq_awards ra
    JOIN rfqs r ON r.id = ra.rfq_id
    JOIN quotation_versions qv ON qv.id = ra.quotation_version_id
    JOIN quotations q ON q.id = qv.quotation_id
    WHERE ra.id = $1
    RETURNING *
`;

export const insertPurchaseOrderItemsQuery = `
    INSERT INTO purchase_order_items (
        purchase_order_id, product_name, unit, specifications,
        quantity, unit_price, currency, tax_percent, lead_time_days
    )
    SELECT
        $1, ri.product_name, ri.unit, ri.specifications,
        qi.offered_quantity, qi.unit_price, qi.currency,
        COALESCE(qi.tax_percent, 0), qi.lead_time_days
    FROM rfq_awards ra
    JOIN quotation_items qi ON qi.quotation_version_id = ra.quotation_version_id
    JOIN rfq_items ri ON ri.id = qi.rfq_item_id
    WHERE ra.id = $2
    ORDER BY qi.id
`;
