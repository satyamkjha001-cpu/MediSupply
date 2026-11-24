# MediSupply – Database Design

## 1. Database Overview

MediSupply will use PostgreSQL as its primary relational database.

The database will manage:

- User accounts and authentication.
- Buyer and supplier organizations.
- Organization memberships.
- Pharmaceutical products.
- Supplier product listings.
- Requests for quotations (RFQs).
- Supplier quotations and quotation versions.
- NDA agreements.
- Documents and access records.
- Audit logs.
- Notifications.
- External integration events.

**Current status:** PostgreSQL is the intended database. The database schema and application connection have not yet been implemented.

## 2. Database Technology

| Component | Technology | Status |
|---|---|---|
| Database | PostgreSQL | Selected |
| Database client | DBeaver | Development tool |
| Database container | Docker | Development environment |
| ORM | Prisma | Planned |
| Query language | SQL | To be learned and used |
| Schema management | Prisma Migrations | Planned |

SQL fundamentals should be learned before relying on an ORM.

## 3. Proposed Database Entities

The following entities are proposed. They are not implemented tables.

### 3.1 Users and Organizations

| Entity | Purpose |
|---|---|
| users | Store user account information |
| organizations | Store buyer and supplier organization information |
| organization_members | Connect users to organizations |
| organization_documents | Store organization verification document records |

A user may belong to an organization. An organization may have multiple members.

An organization can act as a buyer, supplier, or both. It must complete the relevant verification requirements for each role.

### 3.2 Products

| Entity | Purpose |
|---|---|
| products | Store the common pharmaceutical product catalog |
| product_categories | Organize products into categories |
| supplier_products | Connect suppliers to products they offer |

A supplier product listing may contain supplier-specific information such as price, availability, minimum order quantity and product identifiers.

Product and supplier listing fields require further business analysis.

### 3.3 RFQ Management

| Entity | Purpose |
|---|---|
| rfqs | Store buyer requests for quotations |
| rfq_items | Store products and quantities requested in an RFQ |
| rfq_invitations | Track suppliers invited to respond to an RFQ |

An RFQ belongs to a buyer organization.

An RFQ can contain multiple requested products.

MediSupply will support both:
- Public RFQ discovery by eligible suppliers.
- Private RFQs shared with specifically invited suppliers.

Eligibility, visibility and authorization rules must be enforced by the application.

### 3.4 Quotations

| Entity | Purpose |
|---|---|
| quotations | Store supplier responses to RFQs |
| quotation_items | Store product-level pricing and quantities |
| quotation_status_history | Track quotation status changes |
| quotation_versions | Preserve submitted quotation revisions |

A quotation belongs to a supplier organization and a particular RFQ.

A quotation contains one or more quotation items corresponding to requested RFQ items.

Quotation revisions must preserve previous submitted versions, including their timestamps. Earlier submitted versions must not be silently overwritten.

The exact versioning structure will be finalized during schema design.

### 3.5 NDA and Documents

| Entity | Purpose |
|---|---|
| nda_agreements | Track agreements between relevant parties |
| documents | Store document metadata and storage references |
| document_access_logs | Track document access events |

MediSupply will support:

- Organization-level NDA agreements for ongoing relationships.
- RFQ-specific NDA agreements when additional confidentiality requirements apply.

Actual document files should be stored in an appropriate file or object storage system, not directly inside ordinary database records.

The database should store metadata, ownership, access rules and storage references.

Supplier commercial identity may be masked from buyers until the required NDA or authorization is completed. Platform administrators must retain access to the actual verified identity.

Regulatory credentials and verification status must not be concealed from parties who are legally or operationally required to review them.

### 3.6 Audit and Integrations

| Entity | Purpose |
|---|---|
| audit_logs | Track important user and system actions |
| notifications | Store notification records |
| integration_events | Track external integration activity |
| webhook_events | Track received and processed webhook events |

These records will help with traceability, debugging and integration reliability.

## 4. Proposed Entity Relationships

The following relationships describe the initial design:

```text
users
  |
  | many-to-many through organization_members
  |
organizations
  |
  |-- organization_documents
  |
  |-- supplier_products
  |
  |-- rfqs (buyer organization)
  |      |
  |      |-- rfq_items
  |      |
  |      |-- rfq_invitations
  |      |
  |      |-- quotations
  |              |
  |              |-- quotation_items
  |              |
  |              |-- quotation_versions
  |              |
  |              |-- quotation_status_history
  |
  |-- nda_agreements
  |
  |-- documents
  |
  |-- audit_logs
```

Additional relationships will connect products to categories, supplier listings, RFQ items and quotation items.

This is a conceptual diagram, not a finalized relational schema.

## 5. Important Database Constraints

The following constraints should be considered during schema design.

### User and organization constraints

- User email addresses should be unique.
- A user should not have duplicate membership in the same organization.
- An organization may have buyer and supplier capabilities.
- Each organization must satisfy the verification requirements for the roles it uses.

### RFQ constraints

- Every RFQ must belong to a buyer organization.
- An RFQ must contain at least one item before publication.
- RFQ quantities must be positive.
- Only authorized buyers should manage their organization's RFQs.
- Only eligible suppliers should discover or respond to public RFQs.
- Private RFQs should be accessible only to authorized invited suppliers.

### Quotation constraints

- Every quotation must reference an existing RFQ.
- Every quotation must belong to a supplier organization.
- A supplier must not submit a quotation to its own RFQ.
- Quotation items must correspond to items requested in the relevant RFQ.
- Prices and quantities must satisfy defined business rules.
- Submitted quotation versions must be preserved.
- Only authorized buyers should be able to accept a quotation.

### Procurement constraints

- The system must prevent conflicting acceptance decisions for the same RFQ.
- Acceptance must be handled transactionally.
- Historical quotation and procurement records must remain traceable.

The exact database constraints and transaction strategy will be finalized during schema design.

## 6. Important Data Design Principles

### Primary Keys

Every entity should have a primary key that uniquely identifies its records.

### Foreign Keys

Foreign keys should enforce relationships between related records.

### Unique Constraints

Use unique constraints to prevent duplicate records where business rules require uniqueness.

### NOT NULL Constraints

Use NOT NULL for fields that are mandatory.

### Transactions

Use database transactions when multiple related operations must succeed or fail together.

For example, accepting a quotation may require updating the selected quotation and the RFQ status consistently.

### Indexes

Indexes should be added to frequently queried fields after considering actual query patterns.

Potential candidates include:

- User email.
- Organization ID.
- RFQ status.
- RFQ creation date.
- Supplier organization ID.
- Quotation RFQ ID.
- Document owner ID.

## 7. Data Security and Integrity

The database design must support:

- Secure storage of password hashes rather than plaintext passwords.
- Organization-level data isolation.
- Role-based access control.
- Document ownership and authorization.
- Audit history for sensitive actions.
- Referential integrity through foreign keys.
- Safe handling of sensitive business information.
- Controlled visibility of supplier commercial identity.

Application-level authorization is still required. Database relationships alone do not guarantee that a user is authorized to access a record.

## 8. Confirmed Business Decisions

These are the initial product decisions approved for MediSupply.

| Decision | Selected approach |
|---|---|
| RFQ discovery | Both public discovery and private invitations |
| Supplier identity visibility | Masked until required NDA or authorization |
| NDA scope | Both organization-level and RFQ-specific |
| Quotation revisions | Version history; preserve previous submitted versions |
| Organization roles | One organization may act as buyer and supplier, subject to separate verification |

These decisions define the initial product direction. Any later change must be reflected in the database design and relevant documentation.

## 9. Database Implementation Roadmap

1. Learn relational database fundamentals.
2. Understand tables, rows, columns and data types.
3. Learn primary keys and foreign keys.
4. Learn one-to-one, one-to-many and many-to-many relationships.
5. Learn SQL CRUD operations.
6. Learn joins and aggregate queries.
7. Understand normalization.
8. Design the initial MediSupply relational schema.
9. Implement tables and constraints in PostgreSQL.
10. Learn Prisma.
11. Translate the approved design into Prisma models.
12. Create and test migrations.
13. Connect Prisma to the Express application.
14. Test relationships and transaction behavior.

## 10. Current Database Status

| Task | Status |
|---|---|
| PostgreSQL selected | Confirmed |
| Docker environment | Previously configured; verify current state |
| DBeaver setup | Previously configured; verify current state |
| Initial database design | Documented |
| Initial business decisions | Confirmed |
| SQL schema | Not implemented |
| Prisma dependency | Not installed |
| Prisma schema | Empty |
| Database connection code | Empty |
| Database integration tests | Not implemented |

Update this section only after verifying actual implementation.