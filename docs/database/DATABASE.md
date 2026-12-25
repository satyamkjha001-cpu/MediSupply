# MediSupply — Database Architecture & Design

**Last checked against code and database:** 2026-12-25  
**Database:** PostgreSQL  
**Backend:** Node.js + Express 5  
**Current database access:** Native `pg` connection pool + parameterized SQL  
**Architecture:** Modular monolith  
**ORM:** None. SQL is written directly.

This is the starting point for database information.

| Document | Purpose |
|---|---|
| [DATABASE.md](DATABASE.md) | Domain model, relationships and business rules |
| [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) | Every table, column, key, check and index |
| [schema.sql](schema.sql) | DDL that rebuilds the full schema on an empty database |
| [DATABASE_MIGRATIONS.md](DATABASE_MIGRATIONS.md) | Setup, migrations and change policy |
| [DATABASE_DESIGN_PROPOSAL.md](DATABASE_DESIGN_PROPOSAL.md) | Open gaps and decisions |

The live PostgreSQL database is the authority on what exists. Sections marked
*not implemented* have tables but no application code.

## 1. Project overview

MediSupply is a B2B pharmaceutical procurement platform connecting pharmaceutical buyers and suppliers.

The platform supports:

- Organization registration and membership.
- Buyer and supplier verification.
- Shared pharmaceutical product catalog.
- Supplier-specific product listings.
- Public and private Requests for Quotations (RFQs).
- Supplier invitations and quotation submissions.
- Quotation revisions and comparison.
- RFQ awards.
- Organization-level and RFQ-level NDAs.
- Document management and access control.
- Audit logs, integrations and webhook processing.

## 2. Core domain architecture

### 2.1 Users and organizations

- A **user** represents an individual account.
- An **organization** represents a business.
- Users join organizations through organization memberships.
- An organization may operate as a buyer, supplier, or both.
- Buyer and supplier verification are independent business concerns.
- Organization membership roles currently include `owner`, `admin` and `member`.
- Backend authorization must enforce permissions. Frontend visibility is not authorization.

The tables are `users`, `user_tokens`, `rate_limits`, `organizations`, `organization_members` and `organization_verifications`.

`users.platform_role` (`buyer`, `supplier` or `admin`) is separate from the membership role inside an organization.

There are no separate `buyers` or `suppliers` tables. Do not introduce them without an explicit architecture decision.

`organization_verifications.role_type` identifies a verification category. Do not assume it alone defines whether an organization has buyer or supplier capabilities.

### 2.2 Product catalog

The product model has two levels:

**Products**
- Shared catalog identity.
- Product name.
- Generic name.
- Manufacturer.
- Strength.
- Dosage form.
- Pack size.
- Description.

**Supplier products**
- Supplier organization.
- Catalog product.
- Supplier SKU.
- Supplier-specific price and currency.
- Minimum order quantity.
- Available quantity.
- Availability status.

The shared product identity belongs in `products`. Supplier-specific commercial information belongs in `supplier_products`.

### 2.3 RFQ workflow

1. A buyer organization creates an RFQ.
2. The RFQ contains one or more requested items.
3. The buyer can publish it publicly or restrict it to invited suppliers.
4. Private RFQs use supplier invitations.
5. Eligible suppliers review the RFQ and submit quotations.
6. Buyers compare each supplier's latest submitted version.
7. The buyer accepts one submitted version, which awards the RFQ, or rejects versions individually.

Status changes enforced by the application:

| RFQ status | Can move to |
|---|---|
| `draft` | `published`, `cancelled` |
| `published` | `closed`, `cancelled`, `awarded` |
| `closed`, `cancelled`, `awarded` | — |

Publishing requires at least one item and, if a deadline is set, one in the future.

An RFQ belongs to a buyer organization and is created by a user.

### 2.4 Quotations

- A quotation belongs to an RFQ and supplier organization.
- A quotation can have multiple versions.
- Each version contains quotation items.
- Submitted revisions should be preserved rather than overwritten.
- A quotation item responds to an RFQ item.

The tables are `quotations`, `quotation_versions`, `quotation_items`, `quotation_decisions` and `rfq_awards`.

- A version moves from `draft` to `submitted`, and a submitted version can be `withdrawn` until it is decided.
- Buyers can decide only on the latest version that is not a draft. Submitting a new version replaces the one before it, and withdrawing the latest does not bring an older one back. The API enforces this; there is no database constraint.
- Accept and reject are stored in `quotation_decisions`, not in the version status. Each version can be decided once.
- Accepting writes the decision, the award, the RFQ status, the purchase order, the audit entries and the notifications in one transaction.

#### Purchase orders

- Accepting a quotation is the only way to create an order. Each award has exactly one.
- An order copies the products, quantities, prices, tax and delivery location, and never changes. Organization names and the RFQ title are read live.
- Totals are kept per currency and are never converted. Tax is rounded per line.
- Orders have no status. Confirmation, delivery, payments and invoices are not implemented.

### 2.5 NDA and identity disclosure (not implemented)

The schema is designed for:
- Organization-level NDAs.
- RFQ-level NDAs.
- Buyer and supplier signatures.
- NDA status and expiry.

Supplier identity masking must be enforced by backend authorization and query design. Hiding a supplier's name in the frontend is not sufficient.

The current NDA schema explicitly stores buyer and supplier organization IDs. Multi-party NDA requirements remain a design decision.

### 2.6 Documents

- Files are stored outside PostgreSQL in private storage. Only organization verification documents are implemented today.
- PostgreSQL stores document metadata and storage keys.
- `document_links` associates documents with application entities.
- Every document access must be authorized server-side.
- Sensitive document access should be auditable according to the approved audit policy.

### 2.7 Notifications and audit

- `notifications` stores in-app messages for RFQ invitations and quotation events, one row per recipient.
- `audit_logs` stores RFQ, quotation and verification actions with old and new values.

### 2.8 Integrations and webhooks (not implemented)

- `integration_connections` stores organization-level integration metadata.
- Access and refresh tokens must be encrypted at rest.
- `webhook_events` stores incoming webhook payloads and processing state.
- Webhook processing should be idempotent.
- Secrets and tokens must never be written to application logs.

## 3. Physical domain model

The database contains 25 tables.

| Domain | Tables |
|---|---|
| Identity and organizations | `users`, `user_tokens`, `rate_limits`, `organizations`, `organization_members`, `organization_verifications` |
| Product catalog | `products`, `supplier_products` |
| RFQ | `rfqs`, `rfq_items`, `rfq_invitations` |
| Quotations and awards | `quotations`, `quotation_versions`, `quotation_items`, `quotation_decisions`, `rfq_awards` |
| NDA and documents | `nda_agreements`, `documents`, `document_links` |
| Notifications, audit and integrations | `notifications`, `audit_logs`, `integration_connections`, `webhook_events` |

### Relationships

```mermaid
erDiagram
  users ||--o{ user_tokens : "email links"
  users ||--o{ organization_members : joins
  organizations ||--o{ organization_members : has
  organizations ||--o{ organization_verifications : "verified by"
  organizations ||--o{ supplier_products : lists
  products ||--o{ supplier_products : "offered as"
  organizations ||--o{ rfqs : "buyer creates"
  rfqs ||--|{ rfq_items : contains
  products |o--o{ rfq_items : "may reference"
  rfqs ||--o{ rfq_invitations : invites
  organizations ||--o{ rfq_invitations : "supplier receives"
  rfqs ||--o{ quotations : receives
  organizations ||--o{ quotations : "supplier submits"
  quotations ||--|{ quotation_versions : revises
  quotation_versions ||--|{ quotation_items : prices
  rfq_items ||--o{ quotation_items : "answered by"
  quotation_versions ||--o| quotation_decisions : "decided by"
  rfqs ||--o{ rfq_awards : "awarded through"
  quotation_versions ||--o{ rfq_awards : wins
  organizations ||--o{ nda_agreements : "party to"
  organizations |o--o{ documents : owns
  documents ||--o{ document_links : "linked by"
  users ||--o{ notifications : receives
  organizations |o--o{ audit_logs : "recorded for"
  organizations ||--o{ integration_connections : connects
```

`webhook_events` and `rate_limits` stand alone. User audit columns such as `created_by` are omitted.

## 4. Critical business integrity rules

1. A user must have the required active organization membership and permissions before performing organization actions.
2. Buyer actions must validate the organization's buyer eligibility according to the approved policy.
3. Supplier actions must validate the organization's supplier eligibility according to the approved policy.
4. A supplier must be eligible to access a private RFQ before viewing protected RFQ information.
5. A quotation must belong to the supplier organization submitting it and the RFQ it answers.
6. A quotation item must reference an RFQ item belonging to the same RFQ as the quotation.
7. An award's RFQ must match the RFQ of the awarded quotation version.
8. NDA scope, parties, status and expiry must be validated before disclosing protected information.
9. Document access must be authorized for the requesting user and organization.
10. Important procurement operations should use database transactions.
11. Submitted quotation versions must remain historically reproducible.
12. A supplier organization must not quote on its own RFQ.
13. Audit logs must not store credentials, tokens or unnecessary sensitive information.

**Important:** Foreign keys ensure that referenced rows exist. They do not automatically enforce all business relationships. For example, separate foreign keys do not guarantee that a quotation item and its parent quotation refer to the same RFQ. The application must enforce that rule transactionally or the database must use deliberately designed composite constraints.

## 5. Confirmed business decisions

| Decision | Approach | State |
|---|---|---|
| RFQ discovery | Public discovery and private invitations | Implemented |
| Quotation revisions | Preserve previously submitted versions | Implemented |
| Organization roles | One organization may buy and supply, each verified separately | Implemented |
| NDA scope | Organization-level and RFQ-specific | Not implemented |
| Supplier identity | Masked until the required NDA or authorization | Not implemented; buyers see supplier names |

## 6. Technical decisions

- Access goes through one shared `pg` pool in `server/src/config/database.js`.
- Every query uses parameters. Never build SQL from user input.
- Multi-step writes run in a transaction, with `FOR UPDATE` locks on the rows being decided.
- Money is `numeric(14,2)`, quantities are `numeric(14,3)`. `pg` returns both, and `bigint` IDs, as strings.
- No ORM is used. Adding one needs its own approved plan.
