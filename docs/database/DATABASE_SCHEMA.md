# MediSupply — PostgreSQL Schema

**Snapshot date:** 2026-12-25, read from the local development database  
**Database:** PostgreSQL 18.3, schema `public`  
**Rebuildable DDL:** [schema.sql](schema.sql)

This document describes what physically exists. Business rules are in
[DATABASE.md](DATABASE.md). If this file and the live database disagree, the
live database is correct and this file must be updated.

## 1. Summary

| Object | Count |
|---|---:|
| Tables | 25 |
| Columns | 217 |
| Primary keys | 25 |
| Foreign keys | 45 |
| Unique constraints | 18 |
| Check constraints | 24 |
| Indexes | 63 (25 primary key, 18 unique constraint, 20 additional) |
| Views, functions, triggers, enum types | 0 |

Every table has a `bigint GENERATED ALWAYS AS IDENTITY` primary key named `id`,
except `rate_limits`, which is keyed by `key_hash`.
Every foreign key uses `ON DELETE NO ACTION` and `ON UPDATE NO ACTION`, so
referenced rows cannot be deleted while children exist. The one exception is
`user_tokens.user_id`, which uses `ON DELETE CASCADE`.

| Domain | Table | Purpose |
|---|---|---|
| Identity and organizations | [`users`](#users) | Individual accounts, password hashes and platform role |
| Identity and organizations | [`user_tokens`](#user_tokens) | Email verification and password reset links |
| Identity and organizations | [`rate_limits`](#rate_limits) | Short-lived attempt counters for sign-in and emailed links |
| Identity and organizations | [`organizations`](#organizations) | Businesses (buyer, supplier or both) |
| Identity and organizations | [`organization_members`](#organization_members) | User membership and role inside an organization |
| Identity and organizations | [`organization_verifications`](#organization_verifications) | Current buyer/supplier verification state per organization |
| Product catalog | [`products`](#products) | Shared pharmaceutical catalog |
| Product catalog | [`supplier_products`](#supplier_products) | Supplier-specific price, stock and availability for a product |
| RFQ | [`rfqs`](#rfqs) | Requests for quotation created by buyer organizations |
| RFQ | [`rfq_items`](#rfq_items) | Products and quantities requested in an RFQ |
| RFQ | [`rfq_invitations`](#rfq_invitations) | Suppliers invited to a private RFQ |
| Quotations and awards | [`quotations`](#quotations) | One quotation per supplier organization per RFQ |
| Quotations and awards | [`quotation_versions`](#quotation_versions) | Draft, submitted and withdrawn revisions of a quotation |
| Quotations and awards | [`quotation_items`](#quotation_items) | Offered quantity, price, tax and lead time per RFQ item |
| Quotations and awards | [`quotation_decisions`](#quotation_decisions) | Buyer accept/reject decision per quotation version |
| Quotations and awards | [`rfq_awards`](#rfq_awards) | Award of an RFQ to a quotation version |
| Purchase orders | [`purchase_orders`](#purchase_orders) | The order created when a quotation is accepted |
| Purchase orders | [`purchase_order_items`](#purchase_order_items) | Copied products, quantities, prices and tax of an order |
| NDA and documents | [`nda_agreements`](#nda_agreements) | Organization-level or RFQ-level NDAs (no application code uses it yet) |
| NDA and documents | [`documents`](#documents) | Metadata and storage key of private files |
| NDA and documents | [`document_links`](#document_links) | Links a document to an application entity |
| Notifications, audit and integrations | [`notifications`](#notifications) | In-app notifications per user |
| Notifications, audit and integrations | [`audit_logs`](#audit_logs) | History of important actions |
| Notifications, audit and integrations | [`integration_connections`](#integration_connections) | External provider connections and encrypted tokens (no application code uses it yet) |
| Notifications, audit and integrations | [`webhook_events`](#webhook_events) | Received webhook payloads and processing state (no application code uses it yet) |

## 2. Tables

`NN` = NOT NULL. `References` lists the foreign key target.

### users

Individual accounts, password hashes and platform role.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| first_name | varchar(100) | NN | — | — |
| last_name | varchar(100) | NN | — | — |
| email | varchar(255) | NN | — | — |
| password_hash | text | NN | — | — |
| phone | varchar(20) | NULL | — | — |
| email_verified_at | timestamptz | NULL | — | — |
| is_active | boolean | NN | `true` | — |
| last_login_at | timestamptz | NULL | — | — |
| created_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |
| updated_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |
| platform_role | text | NN | `'buyer'` | — |
| password_changed_at | timestamptz | NULL | — | — |

- Unique: `(email)`
- Unique: `(phone)`
- Check: `platform_role` is one of `buyer`, `supplier`, `admin`
- `password_changed_at` is set by a password reset. Sessions issued before it are rejected.

### user_tokens

Email verification and password reset links.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| user_id | bigint | NN | — | `users.id` |
| purpose | text | NN | — | — |
| token_hash | text | NN | — | — |
| expires_at | timestamptz | NN | — | — |
| created_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |

- Unique: `(user_id, purpose)`
- Unique: `(token_hash)`
- Check: `purpose` is one of `email_verification`, `password_reset`
- Only the SHA-256 hash of a token is stored. The row is deleted when the link is used.

### rate_limits

Short-lived attempt counters for sign-in and emailed links.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| key_hash | text | NN | — | — |
| attempts | integer | NN | — | — |
| resets_at | timestamptz | NN | — | — |

- Primary key: `(key_hash)`, a SHA-256 hash of the rule with its IP address or email
- The API removes expired rows. It is safe to empty this table: doing so only
  lifts current limits.

### organizations

Businesses (buyer, supplier or both).

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| name | varchar(150) | NN | — | — |
| email | varchar(255) | NN | — | — |
| phone | varchar(20) | NULL | — | — |
| address | text | NULL | — | — |
| created_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |
| updated_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |

- Unique: `(email)`

### organization_members

User membership and role inside an organization.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| organization_id | bigint | NN | — | `organizations.id` |
| user_id | bigint | NN | — | `users.id` |
| membership_role | varchar(30) | NN | — | — |
| status | varchar(20) | NN | `'active'` | — |
| invited_by | bigint | NULL | — | `users.id` |
| joined_at | timestamptz | NULL | — | — |
| created_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |

- Unique: `(organization_id, user_id)`
- Check: `membership_role` is one of `owner`, `admin`, `member`
- Check: `status` is one of `invited`, `active`, `suspended`

### organization_verifications

Current buyer/supplier verification state per organization.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| organization_id | bigint | NN | — | `organizations.id` |
| role_type | varchar(20) | NN | — | — |
| status | varchar(20) | NN | `'pending'` | — |
| submitted_at | timestamptz | NULL | `CURRENT_TIMESTAMP` | — |
| reviewed_by | bigint | NULL | — | `users.id` |
| reviewed_at | timestamptz | NULL | — | — |
| rejection_reason | text | NULL | — | — |
| created_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |
| updated_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |

- Unique: `(organization_id, role_type)`
- Check: `role_type` is one of `buyer`, `supplier`
- Check: `status` is one of `pending`, `approved`, `rejected`, `suspended`

### products

Shared pharmaceutical catalog.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| name | varchar(255) | NN | — | — |
| generic_name | varchar(255) | NULL | — | — |
| manufacturer | varchar(255) | NULL | — | — |
| strength | varchar(100) | NULL | — | — |
| dosage_form | varchar(100) | NULL | — | — |
| pack_size | varchar(100) | NULL | — | — |
| description | text | NULL | — | — |
| created_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |
| updated_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |

### supplier_products

Supplier-specific price, stock and availability for a product.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| supplier_organization_id | bigint | NN | — | `organizations.id` |
| product_id | bigint | NN | — | `products.id` |
| supplier_sku | varchar(100) | NULL | — | — |
| price | numeric(14,2) | NULL | — | — |
| currency | char(3) | NULL | `'INR'` | — |
| minimum_order_quantity | numeric(14,3) | NULL | — | — |
| available_quantity | numeric(14,3) | NULL | — | — |
| is_available | boolean | NN | `true` | — |
| created_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |
| updated_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |

- Unique: `(supplier_organization_id, product_id)`

### rfqs

Requests for quotation created by buyer organizations.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| buyer_organization_id | bigint | NN | — | `organizations.id` |
| created_by | bigint | NN | — | `users.id` |
| title | varchar(255) | NN | — | — |
| description | text | NULL | — | — |
| visibility | varchar(20) | NN | `'public'` | — |
| status | varchar(30) | NN | `'draft'` | — |
| delivery_location | text | NULL | — | — |
| currency | char(3) | NN | `'INR'` | — |
| submission_deadline | timestamptz | NULL | — | — |
| published_at | timestamptz | NULL | — | — |
| created_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |
| updated_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |

- Check: `status` is one of `draft`, `published`, `closed`, `cancelled`, `awarded`
- Check: `visibility` is one of `public`, `private`

### rfq_items

Products and quantities requested in an RFQ.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| rfq_id | bigint | NN | — | `rfqs.id` |
| product_id | bigint | NULL | — | `products.id` |
| product_name | varchar(255) | NN | — | — |
| required_quantity | numeric(14,3) | NN | — | — |
| unit | varchar(50) | NULL | — | — |
| specifications | jsonb | NULL | — | — |
| created_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |

- Check: `required_quantity > 0`

### rfq_invitations

Suppliers invited to a private RFQ.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| rfq_id | bigint | NN | — | `rfqs.id` |
| supplier_organization_id | bigint | NN | — | `organizations.id` |
| invited_by | bigint | NN | — | `users.id` |
| status | varchar(20) | NN | `'pending'` | — |
| invited_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |
| responded_at | timestamptz | NULL | — | — |

- Unique: `(rfq_id, supplier_organization_id)`
- Check: `status` is one of `pending`, `accepted`, `declined`, `expired`

### quotations

One quotation per supplier organization per RFQ.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| rfq_id | bigint | NN | — | `rfqs.id` |
| supplier_organization_id | bigint | NN | — | `organizations.id` |
| created_by | bigint | NN | — | `users.id` |
| created_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |

- Unique: `(rfq_id, supplier_organization_id)`

### quotation_versions

Draft, submitted and withdrawn revisions of a quotation.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| quotation_id | bigint | NN | — | `quotations.id` |
| version_number | integer | NN | — | — |
| status | varchar(20) | NN | `'draft'` | — |
| notes | text | NULL | — | — |
| valid_until | timestamptz | NULL | — | — |
| submitted_at | timestamptz | NULL | — | — |
| created_by | bigint | NN | — | `users.id` |
| created_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |

- Unique: `(quotation_id, version_number)`
- Check: `status` is one of `draft`, `submitted`, `withdrawn`
- Check: `version_number > 0`

### quotation_items

Offered quantity, price, tax and lead time per RFQ item.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| quotation_version_id | bigint | NN | — | `quotation_versions.id` |
| rfq_item_id | bigint | NN | — | `rfq_items.id` |
| offered_quantity | numeric(14,3) | NN | — | — |
| unit_price | numeric(14,2) | NN | — | — |
| currency | char(3) | NN | `'INR'` | — |
| tax_percent | numeric(5,2) | NULL | `0` | — |
| lead_time_days | integer | NULL | — | — |
| created_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |

- Unique: `(quotation_version_id, rfq_item_id)`
- Check: `offered_quantity > 0`
- Check: `unit_price >= 0`

### quotation_decisions

Buyer accept/reject decision per quotation version.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| quotation_id | bigint | NN | — | `quotations.id` |
| quotation_version_id | bigint | NN | — | `quotation_versions.id` |
| rfq_id | bigint | NN | — | `rfqs.id` |
| decided_by | bigint | NN | — | `users.id` |
| decision | varchar | NN | — | — |
| reason | text | NULL | — | — |
| decided_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |

- Unique: `(quotation_version_id)`
- Check: `decision` is one of `accepted`, `rejected`

### rfq_awards

Award of an RFQ to a quotation version.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| rfq_id | bigint | NN | — | `rfqs.id` |
| quotation_version_id | bigint | NN | — | `quotation_versions.id` |
| awarded_by | bigint | NN | — | `users.id` |
| status | varchar(20) | NN | `'awarded'` | — |
| awarded_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |

- Check: `status` is one of `awarded`, `revoked`

### purchase_orders

The order created when a quotation is accepted.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| rfq_award_id | bigint | NN | — | `rfq_awards.id` |
| buyer_organization_id | bigint | NN | — | `organizations.id` |
| supplier_organization_id | bigint | NN | — | `organizations.id` |
| created_by | bigint | NN | — | `users.id` |
| delivery_location | text | NULL | — | — |
| notes | text | NULL | — | — |
| created_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |

- Unique: `(rfq_award_id)`, so an award has at most one order
- Index: `(buyer_organization_id, created_at DESC)`
- Index: `(supplier_organization_id, created_at DESC)`
- The order number, such as `PO-000012`, is built from `id` and is not stored.

### purchase_order_items

Copied products, quantities, prices and tax of an order.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| purchase_order_id | bigint | NN | — | `purchase_orders.id` |
| product_name | varchar(255) | NN | — | — |
| unit | varchar(50) | NULL | — | — |
| specifications | jsonb | NULL | — | — |
| quantity | numeric(14,3) | NN | — | — |
| unit_price | numeric(14,2) | NN | — | — |
| currency | char(3) | NN | — | — |
| tax_percent | numeric(5,2) | NN | `0` | — |
| lead_time_days | integer | NULL | — | — |

- Check: `quantity > 0`
- Check: `unit_price >= 0`
- Index: `(purchase_order_id)`

### nda_agreements

Organization-level or RFQ-level NDAs.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| scope_type | varchar(20) | NN | — | — |
| rfq_id | bigint | NULL | — | `rfqs.id` |
| buyer_organization_id | bigint | NN | — | `organizations.id` |
| supplier_organization_id | bigint | NN | — | `organizations.id` |
| status | varchar(20) | NN | `'pending'` | — |
| document_id | bigint | NULL | — | — |
| buyer_signed_at | timestamptz | NULL | — | — |
| supplier_signed_at | timestamptz | NULL | — | — |
| expires_at | timestamptz | NULL | — | — |
| created_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |

- Check: `organization` scope requires `rfq_id` to be NULL; `rfq` scope requires it to be set
- Check: `scope_type` is one of `organization`, `rfq`
- Check: `status` is one of `pending`, `signed`, `rejected`, `expired`

### documents

Metadata and storage key of private files.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| owner_organization_id | bigint | NULL | — | `organizations.id` |
| uploaded_by | bigint | NN | — | `users.id` |
| original_filename | varchar(255) | NN | — | — |
| storage_key | text | NN | — | — |
| mime_type | varchar(150) | NULL | — | — |
| file_size | bigint | NULL | — | — |
| checksum | varchar(255) | NULL | — | — |
| created_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |

- Unique: `(storage_key)`

### document_links

Links a document to an application entity.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| document_id | bigint | NN | — | `documents.id` |
| entity_type | varchar(50) | NN | — | — |
| entity_id | bigint | NN | — | — |
| access_level | varchar(20) | NN | `'restricted'` | — |
| linked_by | bigint | NULL | — | `users.id` |
| created_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |

- Unique: `(document_id, entity_type, entity_id)`
- Check: `access_level` is one of `restricted`, `organization`, `authorized`

### notifications

In-app notifications per user.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| recipient_user_id | bigint | NN | — | `users.id` |
| type | varchar | NN | — | — |
| message | text | NN | — | — |
| payload | jsonb | NULL | — | — |
| read_at | timestamptz | NULL | — | — |
| created_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |

### audit_logs

History of important actions.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| actor_user_id | bigint | NULL | — | `users.id` |
| organization_id | bigint | NULL | — | `organizations.id` |
| action | varchar(100) | NN | — | — |
| entity_type | varchar(100) | NN | — | — |
| entity_id | bigint | NULL | — | — |
| old_values | jsonb | NULL | — | — |
| new_values | jsonb | NULL | — | — |
| ip_address | inet | NULL | — | — |
| user_agent | text | NULL | — | — |
| created_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |

### integration_connections

External provider connections and encrypted tokens.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| organization_id | bigint | NN | — | `organizations.id` |
| provider | varchar(50) | NN | — | — |
| external_account_id | varchar(255) | NULL | — | — |
| encrypted_access_token | text | NULL | — | — |
| encrypted_refresh_token | text | NULL | — | — |
| token_expires_at | timestamptz | NULL | — | — |
| status | varchar(20) | NN | `'active'` | — |
| metadata | jsonb | NULL | — | — |
| created_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |
| updated_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |

- Unique: `(organization_id, provider)`
- Check: `status` is one of `active`, `expired`, `disabled`

### webhook_events

Received webhook payloads and processing state.

| Column | Type | Null | Default | References |
|---|---|---|---|---|
| id | bigint | NN | Identity | — |
| provider | varchar(50) | NN | — | — |
| external_event_id | varchar(255) | NULL | — | — |
| event_type | varchar(150) | NN | — | — |
| payload | jsonb | NN | — | — |
| processing_status | varchar(20) | NN | `'pending'` | — |
| attempts | integer | NN | `0` | — |
| received_at | timestamptz | NN | `CURRENT_TIMESTAMP` | — |
| processed_at | timestamptz | NULL | — | — |
| error_message | text | NULL | — | — |

- Unique: `(provider, external_event_id)`
- Check: `processing_status` is one of `pending`, `processed`, `failed`

## 3. Foreign keys

| Child column | References | Constraint |
|---|---|---|
| audit_logs.actor_user_id | users.id | `audit_logs_actor_user_id_fkey` |
| audit_logs.organization_id | organizations.id | `audit_logs_organization_id_fkey` |
| document_links.document_id | documents.id | `document_links_document_id_fkey` |
| document_links.linked_by | users.id | `document_links_linked_by_fkey` |
| documents.owner_organization_id | organizations.id | `documents_owner_organization_id_fkey` |
| documents.uploaded_by | users.id | `documents_uploaded_by_fkey` |
| integration_connections.organization_id | organizations.id | `integration_connections_organization_id_fkey` |
| nda_agreements.buyer_organization_id | organizations.id | `nda_agreements_buyer_organization_id_fkey` |
| nda_agreements.rfq_id | rfqs.id | `nda_agreements_rfq_id_fkey` |
| nda_agreements.supplier_organization_id | organizations.id | `nda_agreements_supplier_organization_id_fkey` |
| notifications.recipient_user_id | users.id | `notifications_recipient_user_id_fkey` |
| organization_members.invited_by | users.id | `organization_members_invited_by_fkey` |
| organization_members.organization_id | organizations.id | `organization_members_organization_id_fkey` |
| organization_members.user_id | users.id | `organization_members_user_id_fkey` |
| organization_verifications.organization_id | organizations.id | `organization_verifications_organization_id_fkey` |
| organization_verifications.reviewed_by | users.id | `organization_verifications_reviewed_by_fkey` |
| quotation_decisions.decided_by | users.id | `quotation_decisions_decided_by_fkey` |
| quotation_decisions.quotation_id | quotations.id | `quotation_decisions_quotation_id_fkey` |
| quotation_decisions.quotation_version_id | quotation_versions.id | `quotation_decisions_quotation_version_id_fkey` |
| quotation_decisions.rfq_id | rfqs.id | `quotation_decisions_rfq_id_fkey` |
| quotation_items.quotation_version_id | quotation_versions.id | `quotation_items_quotation_version_id_fkey` |
| quotation_items.rfq_item_id | rfq_items.id | `quotation_items_rfq_item_id_fkey` |
| quotation_versions.created_by | users.id | `quotation_versions_created_by_fkey` |
| quotation_versions.quotation_id | quotations.id | `quotation_versions_quotation_id_fkey` |
| quotations.created_by | users.id | `quotations_created_by_fkey` |
| quotations.rfq_id | rfqs.id | `quotations_rfq_id_fkey` |
| quotations.supplier_organization_id | organizations.id | `quotations_supplier_organization_id_fkey` |
| rfq_awards.awarded_by | users.id | `rfq_awards_awarded_by_fkey` |
| rfq_awards.quotation_version_id | quotation_versions.id | `rfq_awards_quotation_version_id_fkey` |
| rfq_awards.rfq_id | rfqs.id | `rfq_awards_rfq_id_fkey` |
| rfq_invitations.invited_by | users.id | `rfq_invitations_invited_by_fkey` |
| rfq_invitations.rfq_id | rfqs.id | `rfq_invitations_rfq_id_fkey` |
| rfq_invitations.supplier_organization_id | organizations.id | `rfq_invitations_supplier_organization_id_fkey` |
| rfq_items.product_id | products.id | `rfq_items_product_id_fkey` |
| rfq_items.rfq_id | rfqs.id | `rfq_items_rfq_id_fkey` |
| rfqs.buyer_organization_id | organizations.id | `rfqs_buyer_organization_id_fkey` |
| rfqs.created_by | users.id | `rfqs_created_by_fkey` |
| supplier_products.product_id | products.id | `supplier_products_product_id_fkey` |
| supplier_products.supplier_organization_id | organizations.id | `supplier_products_supplier_organization_id_fkey` |
| user_tokens.user_id | users.id | `user_tokens_user_id_fkey` |

## 4. Additional indexes

Primary-key and unique-constraint indexes are not repeated here.

| Table | Index | Definition |
|---|---|---|
| audit_logs | `idx_audit_logs_organization` | `(organization_id, created_at)` |
| notifications | `notifications_recipient_created_idx` | `(recipient_user_id, created_at DESC)` |
| notifications | `notifications_recipient_unread_idx` | `(recipient_user_id, read_at) WHERE (read_at IS NULL)` |
| organization_members | `idx_org_members_user` | `(user_id)` |
| organization_verifications | `idx_org_verifications_status` | `(status)` |
| quotation_decisions | `quotation_decisions_quotation_idx` | `(quotation_id)` |
| quotation_decisions | `quotation_decisions_rfq_decided_idx` | `(rfq_id, decided_at DESC)` |
| quotation_versions | `idx_quotation_versions_quotation` | `(quotation_id)` |
| quotations | `idx_quotations_rfq` | `(rfq_id)` |
| rate_limits | `rate_limits_resets_at_idx` | `(resets_at)` |
| rfq_awards | `rfq_awards_active_rfq_unique` | `UNIQUE (rfq_id) WHERE ((status)::text = 'awarded'::text)` |
| rfq_invitations | `idx_rfq_invitations_supplier` | `(supplier_organization_id)` |
| rfq_items | `idx_rfq_items_rfq` | `(rfq_id)` |
| rfqs | `idx_rfqs_buyer` | `(buyer_organization_id)` |
| rfqs | `idx_rfqs_status_deadline` | `(status, submission_deadline)` |
| supplier_products | `idx_supplier_products_product` | `(product_id)` |
| webhook_events | `idx_webhook_events_status` | `(processing_status, received_at)` |

## 5. Things to know

- `nda_agreements.document_id` has **no foreign key** to `documents`. Add one
  through a migration before the NDA module is built.
- `document_links.entity_id` and `audit_logs.entity_id` are polymorphic and
  cannot have foreign keys. The application must validate them.
- `users.phone` is unique but nullable, so many users may have no phone.
- `webhook_events(provider, external_event_id)` allows several rows with a NULL
  external ID, because PostgreSQL treats NULLs as distinct.
- `rfq_awards_active_rfq_unique` permits only one award with status `awarded`
  per RFQ. Revoked awards do not count.
- `organization_verifications` keeps only the current state. Review history is
  in `audit_logs`.
