# MediSupply – API Documentation

## 1. Overview

MediSupply will expose REST APIs through Node.js and Express.js.

The API will allow buyers, suppliers and administrators to interact with the procurement platform.

**Base URL (planned):**

```text
http://localhost:5000/api/v1
```

**Current implementation status:** API endpoints have not yet been implemented.

## 2. API Conventions

### HTTP Methods

| Method | Purpose |
|---|---|
| GET | Retrieve resources |
| POST | Create resources or perform actions |
| PUT | Replace a resource |
| PATCH | Partially update a resource |
| DELETE | Delete or deactivate a resource where permitted |

### Response Format

The API should eventually use a consistent JSON response format.

Example success response:

```json
{
  "success": true,
  "message": "Request completed successfully",
  "data": {}
}
```

Example error response:

```json
{
  "success": false,
  "message": "Resource not found",
  "errors": []
}
```

These are proposed response conventions, not implemented response formats.

## 3. Health Module

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Check application health |

## 4. Authentication Module

Base path: `/auth`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/register` | Register a user |
| POST | `/login` | Authenticate a user |
| POST | `/refresh-token` | Refresh authentication credentials |
| POST | `/logout` | End an authenticated session |
| GET | `/me` | Retrieve current user information |

Authentication and token lifecycle rules must be finalized before implementation.

## 5. Organization Module

Base path: `/organizations`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/` | Create an organization |
| GET | `/me` | Retrieve current organization |
| PATCH | `/me` | Update organization details |
| GET | `/:organizationId` | Retrieve an authorized organization |
| POST | `/:organizationId/members` | Add an organization member |
| GET | `/:organizationId/members` | List organization members |

Buyer and supplier capabilities may belong to the same organization.

Role verification must be enforced before allowing procurement actions.

## 6. Buyer Module

Base path: `/buyers`

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/profile` | Retrieve buyer profile |
| PATCH | `/profile` | Update buyer profile |
| GET | `/rfqs` | List buyer RFQs |

## 7. Supplier Module

Base path: `/suppliers`

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/profile` | Retrieve supplier profile |
| PATCH | `/profile` | Update supplier profile |
| GET | `/verification` | Retrieve verification status |
| POST | `/verification/documents` | Submit verification documents |
| GET | `/rfqs` | Discover eligible public RFQs |
| GET | `/invitations` | Retrieve private RFQ invitations |

Supplier identity visibility must follow the approved NDA and authorization rules.

## 8. Product Module

Base path: `/products`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/` | Create a product |
| GET | `/` | List products |
| GET | `/:productId` | Retrieve product details |
| PATCH | `/:productId` | Update product details |
| GET | `/categories` | List product categories |

Supplier-specific product listings will be handled separately.

## 9. Supplier Product Module

Base path: `/supplier-products`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/` | Add a supplier product listing |
| GET | `/` | List authorized supplier listings |
| GET | `/:listingId` | Retrieve listing details |
| PATCH | `/:listingId` | Update a listing |
| DELETE | `/:listingId` | Deactivate a listing |

## 10. RFQ Module

Base path: `/rfqs`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/` | Create an RFQ |
| GET | `/` | List accessible RFQs |
| GET | `/:rfqId` | Retrieve RFQ details |
| PATCH | `/:rfqId` | Update an RFQ |
| POST | `/:rfqId/publish` | Publish an RFQ |
| POST | `/:rfqId/close` | Close an RFQ |
| POST | `/:rfqId/invitations` | Invite suppliers |
| GET | `/:rfqId/invitations` | List RFQ invitations |

RFQ visibility must distinguish public discovery from private invitations.

## 11. Quotation Module

Base path: `/quotations`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/` | Submit a quotation |
| GET | `/` | List accessible quotations |
| GET | `/:quotationId` | Retrieve quotation details |
| PATCH | `/:quotationId` | Create a new quotation revision |
| GET | `/:quotationId/versions` | Retrieve quotation history |
| POST | `/:quotationId/withdraw` | Withdraw a quotation |
| POST | `/:quotationId/accept` | Accept a quotation |

Quotation revisions must preserve previous submitted versions.

Acceptance must be authorized and transactionally safe.

## 12. NDA Module

Base path: `/ndas`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/` | Create an NDA agreement |
| GET | `/` | List accessible agreements |
| GET | `/:ndaId` | Retrieve NDA details |
| POST | `/:ndaId/accept` | Record agreement acceptance |
| GET | `/rfqs/:rfqId` | Retrieve RFQ-specific NDA status |

The API must support organization-level and RFQ-specific agreements.

## 13. Document Module

Base path: `/documents`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/` | Upload a document |
| GET | `/` | List authorized documents |
| GET | `/:documentId` | Retrieve document metadata |
| GET | `/:documentId/download` | Obtain authorized download access |
| DELETE | `/:documentId` | Delete or deactivate a document where permitted |

All document operations must enforce access permissions.

## 14. Audit Module

Base path: `/audit`

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/` | Retrieve authorized audit records |
| GET | `/:auditId` | Retrieve an audit record |

Audit records must not be editable through ordinary user-facing endpoints.

## 15. Integration Module

### Webhooks

Base path: `/webhooks`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/zoho` | Receive Zoho webhook events |

### Zoho Integration

Internal services will manage Zoho authentication, CRM communication and synchronization.

Internal integration functions do not necessarily need to be exposed as public REST endpoints.

## 16. API Security Requirements

The API must eventually implement:

- Authentication for protected endpoints.
- Role and organization-based authorization.
- Request validation.
- Rate limiting where appropriate.
- Secure document access.
- Safe error responses.
- Audit logging for important actions.
- Webhook signature or authenticity verification.
- Pagination and filtering for collection endpoints.

## 17. API Implementation Status

| Module | Documentation | Implementation |
|---|---|---|
| Health | Planned | Not implemented |
| Authentication | Planned | Not implemented |
| Organizations | Planned | Not implemented |
| Buyers | Planned | Not implemented |
| Suppliers | Planned | Not implemented |
| Products | Planned | Not implemented |
| RFQs | Planned | Not implemented |
| Quotations | Planned | Not implemented |
| NDA | Planned | Not implemented |
| Documents | Planned | Not implemented |
| Audit | Planned | Not implemented |
| Integrations | Planned | Not implemented |

Update this document when endpoint contracts are finalized or implementation changes.