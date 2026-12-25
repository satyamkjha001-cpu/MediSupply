# MediSupply API

Express 5 API with PostgreSQL. To set it up, see the [main README](../README.md).

```bash
npm run dev    # restarts when a file changes
npm start      # runs once
npm test       # needs PostgreSQL
```

## Where things are

```text
src/server.js             Starts the server
src/app.js                Middleware, in the order it runs
src/routes/index.routes.js  Connects every module to its address
src/config/               Environment settings, cookies, database connection
src/middleware/           Sign-in check, CSRF, role checks, error format
src/utils/                Shared helpers: errors, passwords, mailer, rate limits
src/modules/              One folder per business area
```

| Module | Covers |
|---|---|
| `auth` | Registration, sign-in, email verification, password reset |
| `users` | Own profile, platform roles |
| `organizations` | Organizations, verification, private documents |
| `products` | Shared product catalog |
| `suppliers` | Supplier profiles and their product listings |
| `rfqs` | RFQs, invitations, supplier discovery, notifications |
| `quotations` | Quotations, versions, decisions and awards |
| `purchase-orders` | Orders, created when a quotation is accepted |
| `health` | Health check |

## How a request is handled

```text
routes -> validators -> controllers -> services -> PostgreSQL
```

- **routes** list the address, the required role and the steps to run.
- **validators** reject bad input and put clean values on `req`.
- **controllers** read the request and shape the response, nothing more.
- **services** hold the business rules, permission checks and transactions.
- **queries** hold longer SQL, in the modules that have some.

To report a problem, throw an `AppError` or a helper from
`src/utils/error.utils.js`. The error middleware turns it into the response.

## Rules to keep

- Pass values to SQL as `$1`, `$2`, never by joining strings.
- An organization ID from the client only selects a record. Always check the
  signed-in user's membership.
- Answer `404` for another organization's records, so their existence stays hidden.
- Use a transaction when several writes belong together, and write the audit entry
  in the same one.
- Never show buyers a quotation version whose status is `draft`.
- Never log tokens, passwords or links that contain a token.
  The development mailer is the only exception.

## Adding an endpoint

1. Add the service, then its validator, controller and route in the module.
2. For a new module, connect its router in `src/routes/index.routes.js`.
3. Add a test in `tests/integration/`.
4. List it in [API_DOCUMENTATION.md](../API_DOCUMENTATION.md).

For a database change, follow
[changing the schema](../docs/database/DATABASE_MIGRATIONS.md#3-changing-the-schema).
