# MediSupply

## 1. Project Overview

MediSupply is a B2B pharmaceutical procurement platform that connects verified pharmaceutical buyers with verified medical suppliers.

The platform provides a structured environment where buyers can discover pharmaceutical products, publish procurement requirements, request quotations, compare supplier offers, and manage procurement activities.

Suppliers can manage their product catalogs, discover relevant procurement opportunities, respond to RFQs, and manage quotations.

The platform also provides organization verification, NDA management, secure document handling, notifications, audit logging, and third-party integrations.

## 2. Problem Statement

Traditional pharmaceutical procurement can involve fragmented communication, manual quotation collection, limited supplier discovery, and inefficient document exchange.

MediSupply aims to organize these activities into a centralized digital procurement workflow.

### Problems addressed

- Difficulty discovering suitable pharmaceutical suppliers.
- Manual collection and comparison of quotations.
- Limited visibility into procurement requests.
- Inefficient supplier-buyer communication.
- Difficulty managing business verification documents.
- Lack of structured confidentiality and document-access workflows.
- Limited traceability of important procurement activities.

## 3. Project Objectives

1. Connect verified pharmaceutical buyers and suppliers.
2. Provide a searchable pharmaceutical product catalog.
3. Allow buyers to create and publish Requests for Quotation (RFQs).
4. Allow eligible suppliers to respond to RFQs.
5. Enable buyers to compare and select quotations.
6. Manage organization verification and business documents.
7. Support NDA-based confidentiality workflows.
8. Maintain audit records for important activities.
9. Provide a maintainable and secure backend architecture.
10. Support future third-party integrations, including Zoho.

## 4. User Roles

### Buyer

A buyer represents an organization that purchases pharmaceutical products.

Responsibilities:

- Manage organization information.
- Discover pharmaceutical products.
- Create and manage RFQs.
- Invite suppliers where permitted.
- Review supplier quotations.
- Compare commercial offers.
- Accept a suitable quotation.
- Manage relevant NDAs and documents.

### Supplier

A supplier represents an organization that provides pharmaceutical products.

Responsibilities:

- Manage organization information.
- Submit business verification documents.
- Manage pharmaceutical product listings.
- Discover eligible RFQs.
- Respond to procurement requests.
- Create and revise quotations where permitted.
- Manage quotation status.
- Handle NDA and document requirements.

### Administrator

An administrator manages platform operations.

Responsibilities:

- Manage users and organizations.
- Review business verification submissions.
- Verify or reject organization documents.
- Manage platform-level activities.
- Monitor RFQs and quotations.
- Review audit logs.
- Manage integrations and operational issues.

## 5. Core Business Modules

| Module | Description |
|---|---|
| Authentication | Registration, login, password security and session/token management |
| Organization Management | Company profiles, memberships and verification |
| Buyer Management | Buyer organization and procurement management |
| Supplier Management | Supplier profiles and business information |
| Product Catalog | Pharmaceutical products and categories |
| Supplier Products | Supplier-specific product listings and availability |
| RFQ Management | Creation, publication and management of procurement requests |
| Quotation Management | Supplier offers, revisions and buyer selection |
| NDA Management | Confidentiality agreement workflows |
| Document Management | Secure business document storage and access |
| Audit Management | Tracking important platform activities |
| Notifications | Relevant platform notifications |
| Integrations | External services and webhook processing |

## 6. Main Procurement Workflow

1. A buyer registers and creates or joins an organization.
2. The organization submits required verification documents.
3. An administrator reviews the verification submission.
4. An eligible buyer creates an RFQ.
5. The RFQ is published or shared with selected suppliers.
6. Eligible suppliers review the RFQ.
7. Suppliers submit quotations.
8. The buyer reviews and compares quotations.
9. The buyer selects an acceptable quotation.
10. The RFQ moves to the awarded state.
11. Relevant procurement records and audit events are maintained.

## 7. Technology Stack

### Backend

- Node.js
- JavaScript with ES Modules
- Express.js 5
- PostgreSQL
- Prisma ORM (planned)
- Zod validation (planned)

### Security

- JWT-based authentication (planned)
- Password hashing using bcrypt (planned)
- Helmet
- CORS configuration
- Role-based authorization (planned)
- Request validation (planned)

### Development Tools

- Git and GitHub
- Visual Studio Code
- Bruno for API testing
- DBeaver for database management
- Docker for local database infrastructure
- Nodemon for development

### External Integrations

- Zoho CRM (planned)
- Webhook processing (planned)
- Object storage for uploaded documents (planned)

## 8. High-Level Architecture

MediSupply follows a modular backend architecture.

The application separates:

- Routes
- Controllers
- Services
- Middleware
- Database access
- Configuration
- Integrations
- Utilities

Each business module should own its related business logic and expose clearly defined interfaces.

Refer to `ARCHITECTURE.md` for the detailed architecture.

## 9. Database

PostgreSQL is the primary relational database.

The database will manage:

- Users
- Organizations
- Organization memberships
- Organization documents
- Products
- Product categories
- Supplier product listings
- RFQs
- RFQ items
- RFQ invitations
- Quotations
- Quotation items
- NDA agreements
- Documents
- Audit logs
- Notifications
- Integration events

Refer to `DATABASE.md` for the database design and relationships.

## 10. Security Principles

- Never store plain-text passwords.
- Never commit environment variables or secrets.
- Validate incoming request data.
- Enforce authorization on protected resources.
- Separate authentication from authorization.
- Restrict access to confidential business documents.
- Use database constraints to protect data integrity.
- Record important business operations in audit logs.
- Avoid exposing internal errors and sensitive information through API responses.

## 11. Development Scope

### Initial Release

The initial release focuses on:

- Authentication and user management.
- Organization registration and verification.
- Product catalog.
- Supplier product listings.
- RFQ creation and publication.
- Supplier quotation submission.
- Quotation comparison and selection.
- NDA and document management.
- Audit logging.

### Future Enhancements

- Advanced supplier discovery.
- Automated notifications.
- Zoho CRM synchronization.
- Advanced analytics and reporting.
- Additional ERP integrations.
- Procurement and order tracking.
- Payment and logistics integrations, subject to business requirements.

## 12. Development Principles

1. Build working functionality rather than empty modules.
2. Keep business logic outside controllers.
3. Validate inputs before processing requests.
4. Use clear database relationships and constraints.
5. Avoid unnecessary dependencies.
6. Write tests for important business operations.
7. Document architectural and database decisions.
8. Verify every feature before marking it complete.
9. Keep the implementation understandable and maintainable.

## 13. Project Status

**Current stage:** Initial backend scaffolding and requirements definition.

The Express dependencies and project directory structure have been created.

The PostgreSQL database design and backend implementation are still being developed.

Do not assume a feature is implemented merely because its files or directories exist.

See `PROGRESS.md` and `NEXT_TASK.md` for the current implementation status and next development task.