BEGIN;

CREATE TABLE IF NOT EXISTS quotation_decisions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    quotation_id BIGINT NOT NULL REFERENCES quotations(id),
    quotation_version_id BIGINT NOT NULL REFERENCES quotation_versions(id),
    rfq_id BIGINT NOT NULL REFERENCES rfqs(id),
    decided_by BIGINT NOT NULL REFERENCES users(id),
    decision VARCHAR NOT NULL CHECK (decision IN ('accepted', 'rejected')),
    reason TEXT,
    decided_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT quotation_decisions_version_unique UNIQUE (quotation_version_id)
);

CREATE INDEX IF NOT EXISTS quotation_decisions_rfq_decided_idx
    ON quotation_decisions (rfq_id, decided_at DESC);

CREATE INDEX IF NOT EXISTS quotation_decisions_quotation_idx
    ON quotation_decisions (quotation_id);

CREATE UNIQUE INDEX IF NOT EXISTS rfq_awards_active_rfq_unique
    ON rfq_awards (rfq_id)
    WHERE status = 'awarded';

COMMIT;
