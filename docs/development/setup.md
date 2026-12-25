# Development Setup

## Database

Create a PostgreSQL database and load the schema as described in
[Database Setup](../database/DATABASE_MIGRATIONS.md).

## Backend

```bash
cd server
npm install
npm run dev
```

Copy `.env.example` to `.env`, then configure `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN=15m`,
`FRONTEND_ORIGIN=http://localhost:3000`, `NODE_ENV` and `PORT`.

## Frontend

```bash
cd frontend
npm install
npm run dev
```

Copy `.env.example` to `.env.local`. It sets `NEXT_PUBLIC_API_URL=/api` and
`BACKEND_API_ORIGIN=http://localhost:4800`. The Next.js server proxies API
requests so browser cookies remain host-origin cookies.

## Validation

```bash
# from the repository root, with PostgreSQL running
(cd server && npm test)
(cd frontend && npx tsc --noEmit)
(cd frontend && npm run lint)
(cd frontend && npm run build)
```

## Emails in development

No email is sent. Verification and password reset messages are printed in the
terminal running the API. After registering, copy the link from there and open
it in the browser.

## Locked out by the sign-in limit

Five wrong passwords block an account for 15 minutes. To lift all limits in the
development database, run `DELETE FROM rate_limits;`.
