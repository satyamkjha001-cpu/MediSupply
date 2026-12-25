# MediSupply — API

**Checked against the mounted routes:** 2026-12-25  
**Development base URL:** `http://localhost:4800/api`

## Conventions

Success:

```json
{ "success": true, "statusCode": 200, "message": "…", "data": {} }
```

Some older endpoints omit `statusCode`. Errors:

```json
{ "success": false, "statusCode": 404, "errorCode": "…", "message": "…" }
```

Outside production, errors also include `stack`.

- Requests use the session cookie. Bearer tokens are not accepted.
- Signed-in `POST`, `PUT`, `PATCH` and `DELETE` requests need `X-CSRF-Token`.
- "Member" means an active member of the organization involved. "Manager" means
  an active owner or admin of it. "Admin" is a platform administrator.

## Health and authentication

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | Health check |
| POST | `/auth/register` | Public | Register a buyer account and email a verification link |
| POST | `/auth/verification-email` | Public | Email a new verification link; body `email` |
| POST | `/auth/verify-email` | Public | Verify the address; body `token` |
| POST | `/auth/forgot-password` | Public | Email a password reset link; body `email` |
| POST | `/auth/reset-password` | Public | Change the password; body `token`, `password` |
| POST | `/auth/login` | Public | Sign in and set cookies |
| POST | `/auth/logout` | Public | Clear cookies |
| GET | `/auth/me` | Signed in | Current user |

Signing in with the right password before verifying returns `403`
`EMAIL_NOT_VERIFIED`. A used, replaced or expired link returns `400`
`INVALID_OR_EXPIRED_TOKEN`. The two endpoints that email a link give the same
answer whether or not the account exists. Without email delivery, they and
registration return `503` `EMAIL_UNAVAILABLE`.

Too many attempts return `429` `TOO_MANY_ATTEMPTS` with a `Retry-After` header in
seconds. See [the limits](docs/authentication-security.md#rate-limits).

## Users

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET, PATCH | `/users/:id` | Self | Read or update own profile |
| PATCH | `/users/:id/platform-role` | Admin | Assign a platform role |

## Organizations and verification

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/organizations/mine` | Signed in | Own memberships |
| GET | `/organizations` | Admin | List organizations |
| GET | `/organizations/search`, `/filter`, `/pagination`, `/sort`, `/advanced-search` | Admin | Query organizations |
| POST | `/organizations` | Buyer | Create a buyer organization |
| GET | `/organizations/:id` | Member or admin | Read one |
| PUT | `/organizations/:id` | Buyer manager or admin | Update |
| DELETE | `/organizations/:id` | Admin | Delete |
| GET | `/organizations/verifications/pending` | Admin | Review queue |
| POST | `/organizations/:id/verifications/buyer` | Buyer manager | Add buyer capability |
| GET | `/organizations/:id/verifications/:roleType` | Manager or admin | Verification state |
| PATCH | `/organizations/:id/verifications/:roleType` | Admin, not a member | Approve or reject |
| GET | `/organizations/:id/verifications/:roleType/documents` | Manager or admin | List documents |
| POST | `/organizations/:id/verifications/:roleType/documents` | Manager with the matching role | Upload one file in the `document` field |
| GET | `/organizations/:id/verifications/:roleType/documents/:documentId/download` | Manager or admin | Download |

`:roleType` is `buyer` or `supplier`.

## Products

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/products`, `/products/:id` | Public | List or read |
| GET | `/products/search?searchTerm=` | Public | Text search |
| GET | `/products/filter` | Public | By `manufacturer`, `dosage_form`, `strength`, `pack_size` |
| GET | `/products/pagination?page=&limit=` | Public | Paginate |
| GET | `/products/sort?sortBy=&order=` | Public | Sort |
| GET | `/products/advanced-search` | Public | Combine the above |
| POST | `/products` | Admin | Create |
| PATCH, DELETE | `/products/:id` | Admin | Update or delete |

## Suppliers and listings

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/suppliers`, `/search`, `/filter`, `/pagination`, `/sort`, `/advanced-search`, `/count` (under `/suppliers`) | Buyer or admin | Find approved suppliers |
| POST | `/suppliers` | Supplier | Create, or attach an organization the user manages |
| GET | `/suppliers/:id`, `/suppliers/:id/products` | Buyer, admin or supplier member | Read profile or listings |
| PUT, PATCH, DELETE | `/suppliers/:id` | Supplier manager or admin | Change or remove the profile |
| POST | `/suppliers/:id/products` | Approved supplier manager or admin | Add a listing |
| PATCH, DELETE | `/suppliers/:id/products/:productId` | Approved supplier manager or admin | Change or remove a listing |

## RFQs

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/organizations/:organizationId/rfqs` | Buyer manager | Create a draft; each item has a `product_id` or a `product_name` |
| GET | `/organizations/:organizationId/rfqs` | Buyer manager | List the organization's RFQs |
| GET | `/rfqs/discovery` | Supplier or admin | Published RFQs open to a supplier organization |
| GET | `/rfqs/:id` | Buyer member, eligible supplier or admin | Read with items. Once the RFQ is closed, cancelled or awarded, only suppliers with a quotation can read it |
| PATCH | `/rfqs/:id` | Buyer manager | Edit a draft |
| POST | `/rfqs/:id/publish`, `/close`, `/cancel` | Buyer manager | Change status |
| POST | `/rfqs/:id/invitations` | Buyer manager | Invite an approved supplier to a private RFQ |
| GET | `/rfqs/:id/invitations` | Buyer manager or admin | List invitations |
| PATCH | `/rfqs/:id/invitations/:invitationId` | Invited supplier member | Accept or decline |
| GET | `/rfqs/:id/activity` | Buyer member or admin | Activity history |

## Quotations

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/rfqs/:id/quotations` | Approved supplier member | Create a draft; not on the organization's own RFQ |
| GET | `/rfqs/:id/quotations/mine?supplier_organization_id=` | Approved supplier member | Own quotation, or `null`. Each version has the buyer's `decision` |
| GET | `/quotations/:id`, `/quotations/:id/versions` | Supplier member, buyer manager or admin | Read with versions |
| POST | `/quotations/:id/versions` | Approved supplier member | Create a revision |
| PATCH | `/quotations/:id/versions/:versionId` | Approved supplier member | Edit a draft |
| POST | `/quotations/:id/versions/:versionId/submit`, `/withdraw` | Approved supplier member | Submit or withdraw |
| GET | `/rfqs/:id/quotations`, `/rfqs/:id/quotations/compare` | Buyer manager | List quotations, or compare each supplier's current offer |
| POST | `/rfqs/:id/quotations/:quotationId/accept`, `/reject` | Buyer manager | Decide on `quotation_version_id`, with optional `reason`. `409 QUOTATION_VERSION_NOT_LATEST` if a later version was submitted or withdrawn. Accepting after `valid_until` returns `409 QUOTATION_EXPIRED`; rejecting is still allowed |
| GET | `/rfqs/:id/quotation-decisions` | Buyer manager | Decision history |

Creating, editing, revising and submitting stop when the submission deadline passes.

Buyers never receive `draft` versions; a quotation that was never submitted
returns `404` to them. When editing or revising, `null` clears `notes` or
`valid_until`, and leaving a field out keeps its value.

A `valid_until` date without a time lasts until the end of that day in UTC. A
version whose `valid_until` has passed cannot be submitted (`409 QUOTATION_EXPIRED`).

## Purchase orders

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/purchase-orders?page=&limit=` | Signed in | Orders of the user's organizations, newest first |
| GET | `/purchase-orders/:id` | Buyer owner or admin, approved supplier member, or platform admin | Read with items |

Accepting a quotation creates the order and returns it as `purchase_order`. There
is no endpoint to create, change or delete one. Amounts are strings, and `totals`
has one entry per currency.

## Notifications

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| GET | `/notifications` | Signed in | Own notifications |
| PATCH | `/notifications/:notificationId/read` | Signed in | Mark own as read |

## Not available

Buyer directory, NDA, general documents, audit queries, webhooks and refresh
tokens have no mounted endpoints.
