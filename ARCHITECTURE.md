# MediSupply — Architecture

MediSupply has a Next.js frontend in `frontend/`, an Express API in `server/`
and a PostgreSQL database.

```mermaid
flowchart LR
  B[Browser] -->|/api| N[Next.js]
  N -->|rewrite| E[Express API]
  E --> P[(PostgreSQL)]
  E --> F[Private document storage]
```

The browser only talks to the frontend origin. This keeps the session cookies
host-only.

## Request lifecycle

1. Helmet, CORS, JSON and cookie parsing (`server/src/app.js`).
2. CSRF check for signed-in changes.
3. Route in `server/src/routes/index.routes.js`.
4. `authenticateUser`, then role, membership and verification middleware.
5. Validator middleware.
6. Controller, which handles HTTP only.
7. Service, which holds business rules, transactions and SQL.
8. `error.middleware.js`, which formats every error.

## Backend modules

| Module | Path under `server/src/modules/` | Responsibility |
|---|---|---|
| Auth | `auth/` | Registration, login, logout, current user |
| Users | `users/` | Own profile, platform role assignment |
| Organizations | `organizations/` | Organizations, verification, private documents |
| Products | `products/` | Shared catalog |
| Suppliers | `suppliers/` | Supplier profiles and product listings |
| RFQ | `rfqs/` | RFQs, invitations, discovery, activity, notifications |
| Quotations | `quotations/` | Quotations, versions, decisions, awards |
| Purchase orders | `purchase-orders/` | Orders created from accepted quotations |

The buyer directory, NDA, general documents, audit queries, webhooks and Zoho have no code yet.

## Conventions

- Keep business logic in services, not controllers.
- Use parameterized SQL, and a transaction for any multi-step write.
- Validators are hand-written. Zod is planned but not installed.
- Throw `AppError` through `error.utils.js` so responses stay consistent.

More detail: [frontend](docs/architecture/frontend-architecture.md),
[database](docs/database/DATABASE.md),
[authentication](docs/authentication-security.md) and [API](API_DOCUMENTATION.md).
