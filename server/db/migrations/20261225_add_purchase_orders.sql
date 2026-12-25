BEGIN;

-- One order per award, created when a buyer accepts a quotation. Orders copy the
-- agreed terms, so they stay a fixed record of what was bought.
CREATE TABLE IF NOT EXISTS purchase_orders (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    rfq_award_id BIGINT NOT NULL UNIQUE REFERENCES rfq_awards(id),
    buyer_organization_id BIGINT NOT NULL REFERENCES organizations(id),
    supplier_organization_id BIGINT NOT NULL REFERENCES organizations(id),
    created_by BIGINT NOT NULL REFERENCES users(id),
    delivery_location TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS purchase_order_items (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    purchase_order_id BIGINT NOT NULL REFERENCES purchase_orders(id),
    product_name VARCHAR(255) NOT NULL,
    unit VARCHAR(50),
    specifications JSONB,
    quantity NUMERIC(14, 3) NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(14, 2) NOT NULL CHECK (unit_price >= 0),
    currency CHAR(3) NOT NULL,
    tax_percent NUMERIC(5, 2) NOT NULL DEFAULT 0,
    lead_time_days INTEGER
);

CREATE INDEX IF NOT EXISTS purchase_orders_buyer_created_idx
    ON purchase_orders (buyer_organization_id, created_at DESC);

CREATE INDEX IF NOT EXISTS purchase_orders_supplier_created_idx
    ON purchase_orders (supplier_organization_id, created_at DESC);

CREATE INDEX IF NOT EXISTS purchase_order_items_order_idx
    ON purchase_order_items (purchase_order_id);

COMMIT;
