# MediSupply — Database Design Proposal & Gap Register

**Status:** Review register only. No change in this document is approved for implementation.

This document records potential design gaps and decisions. A missing table or column is not automatically a defect. Confirm the product requirement before changing the schema.

## 1. Resolved since the first review

| Concern | Resolution |
|---|---|
| Quotation item must belong to the quotation's RFQ | The quotation service validates items inside the transaction. No database constraint enforces it. |
| Award RFQ must match the quotation RFQ | The accept service checks both inside the transaction. No database constraint enforces it. |
| Conflicting awards | `rfq_awards_active_rfq_unique` allows one active award per RFQ. |
| Notifications | The `notifications` table was added. Preferences and external delivery are still open. |
| Verification review history | Stored in `audit_logs`. |

## 2. Open integrity concerns

### 2.1 Missing NDA document foreign key

`nda_agreements.document_id` does not reference `documents.id`. Add the foreign
key before the NDA module is built.

### 2.2 No migration runner

Migrations are applied by hand and nothing records which have run. Choose a
runner or add a ledger table before a shared environment exists.

### 2.3 Organization capability versus verification

`organization_verifications.role_type` identifies a verification role. It does not necessarily indicate that an organization has enabled buyer or supplier capabilities.

**Decision required:** Decide whether capability is:
- derived from verification records;
- stored directly on `organizations`;
- represented through a separate capability table; or
- derived through another approved model.

Do not create a table until capability lifecycle and authorization rules are defined.

### 2.4 Partial and split awards

`rfq_awards` references an RFQ and quotation version. It does not directly identify the awarded quotation item, quantity or allocation.

**Decision required:** Can a buyer award:
- one complete quotation;
- selected items from a quotation;
- different items to multiple suppliers;
- partial quantities across suppliers?

Today a buyer accepts one complete quotation version per RFQ. If partial or split awards are required, design an award-item/allocation model first.

## 3. Other potential design gaps

| Area | Current observation | Decision / investigation |
|---|---|---|
| Product categories | No category table in the inspected inventory | Determine whether normalized categories and taxonomy are required |
| RFQ reference number | No dedicated reference-number column in the supplied `rfqs` inventory | Decide whether users need human-readable RFQ references |
| Quotation status history | No dedicated status-history table | Decide whether audit logs are sufficient |
| NDA participants | Current NDA model stores buyer and supplier organizations | Confirm whether more than two parties can participate |
| Document access logs | No dedicated access-log table | Decide whether reads/downloads need separate auditing |
| Notification delivery | In-app only, no preferences | Confirm whether email or another channel is needed |
| Webhook retry history | `webhook_events` stores attempts and latest error | Decide whether per-attempt history is required |
| Organization permissions | Membership roles are owner/admin/member | Confirm whether more granular permissions are needed |
| Delete policy | FKs use `ON DELETE NO ACTION` | Define retention and deletion policy |
| Numeric validation | Some quantity and price checks exist | Define bounds for MOQ, stock, tax, attempts and lead time |
| Index coverage | Some FK columns lack dedicated leading indexes | Prioritize using actual workload and query plans |

## 4. Security and data governance review

Before production use, review:

- Password hashing and password reset lifecycle.
- Encryption and key management for integration tokens.
- Server-side authorization on every document access.
- Storage-key confidentiality and object-storage permissions.
- Supplier identity masking in backend queries and responses.
- Audit-log content and retention.
- Webhook signature verification and idempotency.
- Retention and deletion rules for procurement records, NDAs and documents.
- Access restrictions for organization and verification data.

Never store plaintext passwords or log tokens and credentials.

## 5. Requirements before approving a schema change

Every proposed change must document:

1. Business requirement and user story.
2. Existing schema limitation.
3. Proposed table, column, constraint or index changes.
4. Data migration and backfill plan.
5. Application compatibility and deployment order.
6. Rollback or forward-fix strategy.
7. Tests and integrity checks.
8. Project-owner approval.

## 6. Recommended order

1. Add the NDA document foreign key with the NDA module.
2. Choose a migration runner.
3. Decide organization capability semantics.
4. Decide award granularity.
5. Confirm NDA participant scope and document access auditing.
6. Review optional taxonomy and indexing.
