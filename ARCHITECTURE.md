# MediSupply – Backend Architecture

## 1. Architecture Overview

MediSupply is planned as a modular backend application for a B2B pharmaceutical procurement platform.

The backend will expose REST APIs through Express.js and use PostgreSQL as its relational database.

The architecture is organized by business modules. Each module separates routing, request handling, business logic, and validation.

**Important:** This document describes the intended architecture and the current scaffold. Most source files are currently empty. Do not treat planned components as implemented functionality.

## 2. Technology Stack

| Component | Technology | Status |
|---|---|---|
| Runtime | Node.js | Installed |
| Backend framework | Express 5 | Installed |
| Language | JavaScript (ES Modules) | Configured |
| Database | PostgreSQL | Intended |
| ORM | Prisma | Planned, not installed |
| Validation | Zod | Planned, not installed |
| Authentication | JWT | Planned |
| Password hashing | bcryptjs | Planned, not installed |
| Security headers | Helmet | Installed |
| CORS | cors | Installed |
| Logging | Morgan | Installed |
| Environment variables | dotenv | Installed |
| Development server | Nodemon | Installed |
| API testing | Bruno | Development tool |
| Database client | DBeaver | Development tool |

## 3. Backend Directory Structure

```text
server/
│
├── prisma/
│   ├── schema.prisma
│   └── seed.js
│
├── src/
│   │
│   ├── app.js
│   ├── server.js
│   │
│   ├── config/
│   │   ├── database.js
│   │   ├── env.js
│   │   └── logger.js
│   │
│   ├── controllers/
│   │   └── health.controller.js
│   │
│   ├── middleware/
│   │   ├── auth.middleware.js
│   │   ├── error.middleware.js
│   │   ├── not-found.middleware.js
│   │   ├── request-logger.middleware.js
│   │   └── role.middleware.js
│   │
│   ├── modules/
│   │   ├── auth/
│   │   ├── buyers/
│   │   ├── suppliers/
│   │   ├── products/
│   │   ├── rfq/
│   │   ├── quotations/
│   │   ├── nda/
│   │   ├── documents/
│   │   └── audit/
│   │
│   ├── integrations/
│   │   ├── zoho/
│   │   └── webhooks/
│   │
│   ├── routes/
│   │   ├── health.routes.js
│   │   └── index.routes.js
│   │
│   ├── services/
│   │
│   └── utils/
│       ├── api-response.js
│       ├── app-error.js
│       ├── async-handler.js
│       └── constants.js
│
└── tests/
    ├── unit/
    └── integration/
```

This is the current directory layout. The presence of a file does not imply that its functionality has been implemented.

## 4. Architectural Layers

### 4.1 Application Entry Point — `server.js`

Responsibilities:

- Load the application.
- Start the HTTP server.
- Listen on the configured port.
- Handle server startup and shutdown.

### 4.2 Express Application — `app.js`

Responsibilities:

- Create the Express application.
- Register security middleware.
- Register request logging.
- Register routes.
- Register error-handling middleware.

Keep application configuration separate from server startup.

### 4.3 Configuration — `config/`

Responsibilities:

- `env.js`: Load and expose environment variables.
- `database.js`: Configure the database connection.
- `logger.js`: Centralize logging configuration.

Configuration should be centralized instead of scattered throughout the application.

### 4.4 Routes

Routes define API endpoints and connect HTTP requests to their respective controllers.

Example planned routes:

- `/api/v1/auth`
- `/api/v1/buyers`
- `/api/v1/suppliers`
- `/api/v1/products`
- `/api/v1/rfqs`
- `/api/v1/quotations`
- `/api/v1/nda`
- `/api/v1/documents`
- `/api/v1/audit`
- `/api/v1/health`

These are proposed route prefixes, not verified working endpoints.

### 4.5 Controllers

Controllers handle HTTP-level responsibilities:

- Read request parameters and body.
- Call the appropriate service.
- Return an HTTP response.
- Pass errors to error-handling middleware.

Controllers should not contain complex business logic or direct database operations.

### 4.6 Services

Services contain business logic.

Examples:

- Registering users.
- Creating an RFQ.
- Validating quotation workflows.
- Accepting a quotation.
- Managing supplier verification.

Services should be reusable and should not depend unnecessarily on HTTP request and response objects.

### 4.7 Validators

Validators will validate incoming request data before it reaches business logic.

Zod is the planned validation library, but it has not yet been installed.

### 4.8 Middleware

Planned middleware responsibilities:

| Middleware | Responsibility |
|---|---|
| `auth.middleware.js` | Authenticate incoming requests |
| `role.middleware.js` | Authorize users based on roles |
| `error.middleware.js` | Handle application errors |
| `not-found.middleware.js` | Handle unknown routes |
| `request-logger.middleware.js` | Log incoming requests |

## 5. Business Modules

| Module | Responsibility |
|---|---|
| Auth | Registration, login and authentication |
| Buyers | Buyer organization and profile management |
| Suppliers | Supplier registration, verification and profiles |
| Products | Product catalog management |
| RFQ | Request for quotation management |
| Quotations | Supplier quotations and buyer decisions |
| NDA | Non-disclosure agreement management |
| Documents | Organization and procurement documents |
| Audit | Track important system activities |

Each module is intended to contain its own routes, controllers, services and validators where applicable.

## 6. External Integrations

### Zoho CRM

Planned responsibilities:

- Synchronize relevant organization information.
- Exchange selected business records.
- Track integration failures.
- Manage authentication with Zoho.

### Webhooks

Planned responsibilities:

- Receive external events.
- Validate incoming webhook requests.
- Process events safely.
- Track webhook delivery and processing status.

External integrations should be isolated from core procurement business logic.

## 7. Request Lifecycle

The intended request lifecycle is:

```text
Client
  |
  v
Express Application
  |
  v
Security and Request Middleware
  |
  v
API Router
  |
  v
Authentication / Authorization
  |
  v
Request Validation
  |
  v
Controller
  |
  v
Service Layer
  |
  v
Database Layer
  |
  v
PostgreSQL
  |
  v
HTTP Response
```

Errors should be forwarded to centralized error-handling middleware.

This is the intended flow; it has not yet been implemented or tested.

## 8. Database Architecture

PostgreSQL is the intended relational database.

Prisma is planned as the ORM after SQL fundamentals have been covered.

The database design will eventually support:

- Users and organizations.
- Organization memberships.
- Buyers and suppliers.
- Products and supplier product listings.
- RFQs and RFQ items.
- Quotations and quotation items.
- NDA agreements.
- Documents and access records.
- Audit logs.
- Notifications.
- External integration events.

The actual schema and relationships will be documented in `DATABASE.md`.

Unresolved business rules must remain marked as open decisions until confirmed.

## 9. Security Principles

The backend must eventually implement:

- Password hashing.
- Secure authentication.
- Role-based authorization.
- Input validation.
- Secure environment variable handling.
- HTTP security headers.
- Controlled CORS configuration.
- Document access authorization.
- Audit logging for important actions.
- Safe handling of external webhooks.
- Protection against unauthorized procurement actions.

Installing a security-related dependency does not mean the corresponding security feature is implemented.

## 10. Testing Strategy

### Unit Tests

Test individual functions and business rules.

Examples:

- Input validation.
- RFQ business rules.
- Quotation calculations.
- Authorization decisions.

### Integration Tests

Test interactions between application components.

Examples:

- Authentication endpoints.
- RFQ creation.
- Quotation submission.
- Database operations.
- Authorization enforcement.

Bruno will be used for manual API testing.

Automated test infrastructure is not yet verified as implemented.

## 11. Current Implementation Status

Based on the inspected repository:

| Component | Current status |
|---|---|
| Backend folder structure | Created |
| Node.js project | Initialized |
| Express dependency | Installed |
| Helmet, CORS, Morgan | Installed |
| dotenv configuration | Partially written |
| Nodemon | Installed |
| Express application | Empty file |
| Server startup | Empty file |
| Database connection | Empty file |
| Prisma schema | Empty file |
| Middleware | Empty files |
| Controllers | Empty files |
| Routes | Empty files |
| Business modules | Empty files |
| Integration modules | Empty files |
| Automated tests | Not implemented |

## 12. Architectural Development Order

The backend should be implemented incrementally:

1. Environment configuration.
2. Express application setup.
3. HTTP server startup.
4. Health-check endpoint.
5. Centralized error handling.
6. Request logging and security middleware.
7. PostgreSQL connection.
8. SQL fundamentals and database design.
9. Prisma setup and schema.
10. Authentication and authorization.
11. Buyer and supplier modules.
12. Product catalog.
13. RFQ workflow.
14. Quotation workflow.
15. NDA and document management.
16. Audit logging.
17. External integrations.
18. Automated testing and hardening.

Do not jump to later modules before their foundational dependencies are ready.