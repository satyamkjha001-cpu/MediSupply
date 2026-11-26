# MediSupply — API Documentation

## 1. Overview

MediSupply exposes REST APIs through Node.js and Express.js.

The API allows buyers, suppliers and administrators to interact with the pharmaceutical procurement platform.

### Base URL

**Current development URL:**

```text
http://localhost:4800/api
```

**Future consideration:** API versioning can be introduced later using `/api/v1` when the API contracts are finalized.

### Technology

- Node.js
- Express.js 5
- PostgreSQL
- `pg` (node-postgres)
- JSON-based REST APIs

---

## 2. API Conventions

### HTTP Methods

| Method | Purpose |
|---|---|
| GET | Retrieve resources |
| POST | Create resources or perform actions |
| PATCH | Partially update resources |
| PUT | Replace an entire resource |
| DELETE | Delete or deactivate resources where permitted |

### Response Format

The API should follow a consistent JSON response structure.

**Proposed success response:**

```json
{
  "success": true,
  "message": "Request completed successfully",
  "data": {}
}
```

**Proposed error response:**

```json
{
  "success": false,
  "message": "Resource not found",
  "errors": []
}
```

These are proposed response conventions. The actual response format must follow the shared API response utility implemented in the project.

### General Conventions

- Use JSON for request and response bodies.
- Use appropriate HTTP status codes.
- Validate incoming request data.
- Use parameterized SQL queries.
- Apply authentication and authorization to protected endpoints.
- Use pagination for large collections.
- Never expose sensitive organizational or supplier information without authorization.

---

## 3. Health Module

Base path: `/health`

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Check application health |

**Full endpoint:**

```text
GET /api/health
```

---

## 4. Authentication Module

Base path: `/auth`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/auth/register` | Register a user |
| POST | `/auth/login` | Authenticate a user |
| POST | `/auth/refresh-token` | Refresh authentication credentials |
| POST | `/auth/logout` | End an authenticated session |
| GET | `/auth/me` | Retrieve current user information |

Authentication requirements:

- Secure password hashing.
- JWT-based authentication.
- Token expiration and refresh handling.
- Role-based authorization.
- Organization membership verification.

Token lifecycle and session rules must be finalized before implementation.

---

## 5. Organization Module

Base path: `/organizations`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/organizations` | Create an organization |
| GET | `/organizations/me` | Retrieve current organization |
| PATCH | `/organizations/me` | Update organization details |
| GET | `/organizations/:organizationId` | Retrieve an authorized organization |
| POST | `/organizations/:organizationId/members` | Add an organization member |
| GET | `/organizations/:organizationId/members` | List organization members |

Organization requirements:

- An organization can have buyer and supplier capabilities.
- Organization verification must be supported.
- Organization membership must be controlled through authorization.
- Access to organization information must follow role and permission rules.

---

## 6. Buyer Module

Base path: `/buyers`

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/buyers/profile` | Retrieve buyer profile |
| PATCH | `/buyers/profile` | Update buyer profile |
| GET | `/buyers/rfqs` | List buyer RFQs |

Buyer requirements:

- Buyers must belong to an organization.
- Buyer permissions must be verified before procurement actions.
- Buyers can create and manage procurement requests.

---

## 7. Supplier Module

Base path: `/suppliers`

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/suppliers/profile` | Retrieve supplier profile |
| PATCH | `/suppliers/profile` | Update supplier profile |
| GET | `/suppliers/verification` | Retrieve verification status |
| POST | `/suppliers/verification/documents` | Submit verification documents |
| GET | `/suppliers/rfqs` | Discover eligible public RFQs |
| GET | `/suppliers/invitations` | Retrieve private RFQ invitations |

Supplier requirements:

- Suppliers must belong to an organization.
- Supplier verification must be completed before restricted activities.
- Supplier identity visibility must follow NDA and authorization rules.
- Suppliers can manage their product listings and quotations.

---

## 8. Product Module

Base path: `/products`

The Product module manages the global pharmaceutical product catalog.

It is separate from the Supplier Product module, which manages supplier-specific listings, availability and pricing.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/products` | Create a product |
| GET | `/products` | Retrieve all products |
| GET | `/products/:id` | Retrieve product by ID |
| PATCH | `/products/:id` | Partially update a product |
| DELETE | `/products/:id` | Delete a product if it is not referenced by RFQ items |
| GET | `/products/search?searchTerm=` | Search products by text |
| GET | `/products/filter?manufacturer=&dosage_form=&strength=&pack_size=` | Filter products by field values |
| GET | `/products/pagination?page=&limit=` | Retrieve paginated products |
| GET | `/products/sort?sortBy=&order=` | Retrieve sorted products |
| GET | `/products/advanced-search` | Combine search, filtering, sorting and pagination |

### Product Search

Search is performed using case-insensitive PostgreSQL `ILIKE` matching across:

- `name`
- `generic_name`
- `manufacturer`
- `dosage_form`
- `description`

Example:

```text
GET /api/products/search?searchTerm=paracetamol
```

### Product Filtering

Supported filter fields:

- `manufacturer`
- `dosage_form`
- `strength`
- `pack_size`

Example:

```text
GET /api/products/filter?manufacturer=ABC&dosage_form=Tablet
```

### Pagination

Supported query parameters:

| Parameter | Description | Default |
|---|---|---|
| page | Current page number | 1 |
| limit | Number of records per page | 10 |

Example:

```text
GET /api/products/pagination?page=1&limit=10
```

### Sorting

Supported query parameters:

| Parameter | Description |
|---|---|
| sortBy | Column used for sorting |
| order | ASC or DESC |

Example:

```text
GET /api/products/sort?sortBy=name&order=ASC
```

### Advanced Search

Combines:

- Free-text search
- Field-level filters
- Sorting
- Pagination
- Total matching record count

Example:

```text
GET /api/products/advanced-search?searchTerm=paracetamol&sortBy=name&order=ASC&page=1&limit=10
```

The exact query parameter contract must match the implemented product routes and validators.

---

## 9. Supplier Product Module

Base path: `/supplier-products`

This module manages supplier-specific product listings.

A global product describes the pharmaceutical product itself. A supplier product listing describes a particular supplier's offering of that product.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/supplier-products` | Add a supplier product listing |
| GET | `/supplier-products` | List authorized supplier listings |
| GET | `/supplier-products/:listingId` | Retrieve listing details |
| PATCH | `/supplier-products/:listingId` | Update a listing |
| DELETE | `/supplier-products/:listingId` | Deactivate a listing |

Supplier product requirements:

- Reference an existing global product.
- Associate the listing with a supplier organization.
- Maintain supplier-specific pricing and availability.
- Support listing activation and deactivation.
- Enforce supplier ownership and authorization.

---

## 10. RFQ Module

Base path: `/rfqs`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/rfqs` | Create an RFQ |
| GET | `/rfqs` | List accessible RFQs |
| GET | `/rfqs/:rfqId` | Retrieve RFQ details |
| PATCH | `/rfqs/:rfqId` | Update an RFQ |
| POST | `/rfqs/:rfqId/publish` | Publish an RFQ |
| POST | `/rfqs/:rfqId/close` | Close an RFQ |
| POST | `/rfqs/:rfqId/invitations` | Invite suppliers |
| GET | `/rfqs/:rfqId/invitations` | List RFQ invitations |

RFQ requirements:

- Support public RFQ discovery.
- Support private supplier invitations.
- Enforce buyer organization ownership.
- Support RFQ status management.
- Enforce NDA and supplier authorization rules.

---

## 11. Quotation Module

Base path: `/quotations`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/quotations` | Submit a quotation |
| GET | `/quotations` | List accessible quotations |
| GET | `/quotations/:quotationId` | Retrieve quotation details |
| PATCH | `/quotations/:quotationId` | Create a new quotation revision |
| GET | `/quotations/:quotationId/versions` | Retrieve quotation history |
| POST | `/quotations/:quotationId/withdraw` | Withdraw a quotation |
| POST | `/quotations/:quotationId/accept` | Accept a quotation |

Quotation requirements:

- Preserve previous quotation revisions.
- Maintain quotation history.
- Restrict quotation access to authorized organizations.
- Ensure quotation acceptance is transactionally safe.
- Prevent unauthorized modifications after acceptance.

---

## 12. NDA Module

Base path: `/ndas`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/ndas` | Create an NDA agreement |
| GET | `/ndas` | List accessible agreements |
| GET | `/ndas/:ndaId` | Retrieve NDA details |
| POST | `/ndas/:ndaId/accept` | Record agreement acceptance |
| GET | `/ndas/rfqs/:rfqId` | Retrieve RFQ-specific NDA status |

NDA requirements:

- Support organization-level agreements.
- Support RFQ-specific agreements.
- Record agreement acceptance.
- Enforce NDA authorization before revealing protected supplier information.

---

## 13. Document Module

Base path: `/documents`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/documents` | Upload a document |
| GET | `/documents` | List authorized documents |
| GET | `/documents/:documentId` | Retrieve document metadata |
| GET | `/documents/:documentId/download` | Obtain authorized download access |
| DELETE | `/documents/:documentId` | Delete or deactivate a document where permitted |

Document requirements:

- Enforce organization-based access control.
- Protect sensitive verification and procurement documents.
- Validate uploaded file types and sizes.
- Provide secure document download access.
- Record important document operations.

---

## 14. Audit Module

Base path: `/audit`

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/audit` | Retrieve authorized audit records |
| GET | `/audit/:auditId` | Retrieve an audit record |

Audit requirements:

- Record important platform activities.
- Preserve historical records.
- Restrict audit access to authorized users.
- Do not allow ordinary users to modify audit records.

---

## 15. Integration Module

### Webhooks

Base path: `/webhooks`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/webhooks/zoho` | Receive Zoho webhook events |

### Zoho Integration

Internal services will manage:

- Zoho authentication.
- CRM communication.
- Data synchronization.
- Webhook processing.

Internal integration functions do not necessarily need to be exposed as public REST endpoints.

Webhook requests must be authenticated or verified using the appropriate signature mechanism.

---

## 16. API Security Requirements

The API must implement the following security measures:

- Authentication for protected endpoints.
- Role-based authorization.
- Organization-based access control.
- Request validation.
- Parameterized SQL queries.
- Rate limiting where appropriate.
- Secure document access.
- Safe error responses.
- Audit logging for important actions.
- Webhook authenticity verification.
- Pagination and filtering for collection endpoints.
- Protection against unauthorized resource access.

---

## 17. API Implementation Status

This table represents the current development progress and must be updated as modules are implemented and tested.

| Module | Documentation | Implementation Status |
|---|---|---|
| Health | Defined | Implemented |
| Organizations | Defined | Implemented |
| Authentication | Defined | Planned / In progress |
| Buyers | Defined | Planned |
| Suppliers | Defined | In progress |
| Products | Defined | In progress |
| Supplier Products | Defined | Planned |
| RFQs | Defined | In progress |
| Quotations | Defined | In progress |
| NDA | Defined | Planned |
| Documents | Defined | Planned |
| Audit | Defined | Planned |
| Integrations | Defined | In progress |

**Status definitions:**

- **Planned:** Requirements documented, implementation not started.
- **In progress:** Development has started, but functionality is not yet fully verified.
- **Implemented:** Core implementation exists.
- **Tested:** Relevant endpoints have been executed and verified successfully.

Do not mark a module as tested merely because its files or routes exist.

---

## 18. Documentation Maintenance

Update this document whenever:

- An endpoint is added, removed or modified.
- Request or response structures change.
- Validation rules change.
- Authorization requirements change.
- A module moves from planned to in progress, implemented or tested.

The documentation must reflect the actual implementation rather than assumed or future functionality.