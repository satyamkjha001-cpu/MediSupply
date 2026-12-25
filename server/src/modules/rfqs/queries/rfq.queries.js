export const createRfqQuery = `
    INSERT INTO rfqs (
        buyer_organization_id,
        created_by,
        title,
        description,
        visibility,
        status,
        delivery_location,
        currency,
        submission_deadline
    )
    VALUES ($1, $2, $3, $4, $5, 'draft', $6, $7, $8)
    RETURNING *;
`;

export const createRfqItemQuery = `
    INSERT INTO rfq_items (
        rfq_id,
        product_id,
        product_name,
        required_quantity,
        unit,
        specifications
    )
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING *;
`;

export const getRfqByIdQuery = `
    SELECT
        r.*,
        COALESCE(
            json_agg(
                json_build_object(
                    'id', ri.id,
                    'product_id', ri.product_id,
                    'product_name', ri.product_name,
                    'required_quantity', ri.required_quantity,
                    'unit', ri.unit,
                    'specifications', ri.specifications
                )
                ORDER BY ri.id
            ) FILTER (WHERE ri.id IS NOT NULL),
            '[]'::json
        ) AS items
    FROM rfqs r
    LEFT JOIN rfq_items ri
        ON ri.rfq_id = r.id
    WHERE r.id = $1
    GROUP BY r.id;
`;

export const getOrganizationRfqsQuery = `
    SELECT r.*
    FROM rfqs r
    WHERE r.buyer_organization_id = $1
    ORDER BY r.created_at DESC
    LIMIT $2
    OFFSET $3;
`;

export const countOrganizationRfqsQuery = `
    SELECT COUNT(*) AS total
    FROM rfqs
    WHERE buyer_organization_id = $1;
`;

// Keep the conditions the same as countSupplierRfqsQuery, or page counts go wrong.
export const getSupplierRfqsQuery = `
    SELECT r.*
    FROM rfqs r
    WHERE r.status = 'published'
      AND (
        r.visibility = 'public'
        OR EXISTS (
            SELECT 1
            FROM rfq_invitations i
            WHERE i.rfq_id = r.id
              AND i.supplier_organization_id = $1
              AND i.status IN ('pending', 'accepted')
        )
      )
      AND ($2::text = '' OR r.title ILIKE '%' || $2 || '%')
      AND ($3::text = '' OR r.delivery_location ILIKE '%' || $3 || '%')
    ORDER BY r.created_at DESC
    LIMIT $4
    OFFSET $5
`;

export const countSupplierRfqsQuery = `
    SELECT COUNT(*)
    FROM rfqs r
    WHERE r.status = 'published'
      AND (
        r.visibility = 'public'
        OR EXISTS (
            SELECT 1
            FROM rfq_invitations i
            WHERE i.rfq_id = r.id
              AND i.supplier_organization_id = $1
              AND i.status IN ('pending', 'accepted')
        )
      )
      AND ($2::text = '' OR r.title ILIKE '%' || $2 || '%')
      AND ($3::text = '' OR r.delivery_location ILIKE '%' || $3 || '%')
`;
