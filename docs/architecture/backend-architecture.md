# Backend Architecture

- `server/src/server.js`: startup and database connectivity.
- `server/src/app.js`: middleware, CORS, CSRF, routes and error handling.
- `server/src/routes/index.routes.js`: mounted modules.
- `server/src/modules/health/`: health check.
- `server/src/modules/auth/`: registration, login, logout and `/me`.
- `server/src/modules/users/`: own profile and platform roles.
- `server/src/modules/organizations/`: organizations, verification and private documents.
- `server/src/modules/products/`: shared product catalog.
- `server/src/modules/suppliers/`: supplier profiles and listings.
- `server/src/modules/rfqs/`: RFQs, invitations, discovery and notifications.
- `server/src/modules/quotations/`: quotations, versions, decisions and awards.
- `server/src/modules/purchase-orders/`: orders created from accepted quotations.

Every module uses the same subfolders, creating only those it needs: `routes/`,
`controllers/`, `services/`, `validators/`, `queries/` and `middleware/`. Module
folders are plural; file names are singular, such as `rfqs/services/rfq.service.js`.

Requests flow through validation, controllers, services and PostgreSQL queries.
Authentication middleware verifies the access cookie and database user state,
then populates `req.user` and `req.auth`.
