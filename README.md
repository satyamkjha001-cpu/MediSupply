# MediSupply

MediSupply is a B2B pharmaceutical procurement platform. Buyers publish Requests
for Quotation (RFQs), verified suppliers send quotations, and buyers compare them
and accept the best one.

**New here?** Follow [Run it locally](#run-it-locally), then read
[processx.md](processx.md) for the current state, known gaps and next steps.

## How it works

1. A user registers, verifies their email address and creates an organization.
2. The organization uploads its licence documents. An administrator approves or
   rejects it.
3. A buyer drafts an RFQ and publishes it, either to all approved suppliers or
   privately to invited ones.
4. Suppliers draft a quotation and submit it. They can revise it later.
5. The buyer compares the submitted quotations and accepts one, which awards the
   RFQ and creates a purchase order.

There are three kinds of account:

| Account | Can do |
|---|---|
| Buyer | Create RFQs, invite suppliers, compare and accept quotations |
| Supplier | Find RFQs and send quotations, once approved |
| Admin | Review organizations and manage the product catalog |

## Technology

| Part | Built with |
|---|---|
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS 4 |
| Backend | Node.js, Express 5, JavaScript modules |
| Database | PostgreSQL through `pg`, with plain SQL and no ORM |
| Security | Argon2id passwords, JWT in HttpOnly cookies, CSRF protection, rate limits |

## Folders

```text
frontend/        The website. See frontend/README.md
server/          The API. See server/README.md
  src/modules/   One folder per business area: auth, rfqs, quotations, ...
  db/migrations/ Database changes, applied by hand
  tests/         Unit and integration tests
docs/            Detailed documentation, including the database schema
```

The browser only talks to the frontend. Next.js forwards every `/api` request to
the backend, so the login cookies stay on one address.

## Run it locally

You need a recent version of Node.js (tested with 26) and PostgreSQL (tested
with 18).

**1. Create the database**

```bash
createdb medisupply
psql -v ON_ERROR_STOP=1 -d medisupply -f docs/database/schema.sql
```

For PostgreSQL in Docker, see
[database setup](docs/database/DATABASE_MIGRATIONS.md).

**2. Configure**

```bash
cp server/.env.example server/.env
cp frontend/.env.example frontend/.env.local
```

In `server/.env`, set `DATABASE_URL`, and set `JWT_SECRET` to the output of:

```bash
openssl rand -base64 48
```

**3. Start the API**

```bash
cd server && npm install && npm run dev
```

**4. Start the website in a second terminal**

```bash
cd frontend && npm install && npm run dev
```

Open <http://localhost:3000>. The API is at <http://localhost:4800/api>.

### Your first accounts

- **Verify your email:** no email is sent in development. After registering, copy
  the link printed in the API terminal and open it.
- **Become an admin or supplier:** every new account is a buyer. Change it in the
  database, then reload the page:

  ```sql
  UPDATE users SET platform_role = 'admin' WHERE email = 'you@example.com';
  ```

  Use separate accounts to try each side. An admin cannot approve an organization
  they belong to.

## Tests and checks

```bash
cd server && npm test
```

```bash
cd frontend && npx tsc --noEmit && npm run lint && npm run build
```

The backend tests need PostgreSQL. They use the database in `DATABASE_URL` and
remove the accounts, organizations and RFQs they create.

## Common problems

| Problem | Fix |
|---|---|
| The API stops with `JWT_SECRET ...` | Set a random secret of at least 32 bytes in `server/.env` |
| "Unable to reach" or "Unable to verify your session" | Check that the API is running on port 4800 |
| `relation "..." does not exist` | Apply the newer files in `server/db/migrations/` |
| "Verify your email address before signing in" | Open the link printed in the API terminal |
| "Too many attempts" | Wait 15 minutes, or run `DELETE FROM rate_limits;` in development |
| Signed out after 15 minutes | Expected: sessions are short and not renewed |

## Before going live

- Connect a mail provider in `server/src/utils/mailer.js`. Until then, production
  refuses registrations and password resets.
- Set `TRUSTED_PROXIES`, `DOCUMENT_STORAGE_PATH` and an HTTPS `FRONTEND_ORIGIN`.
- Read [authentication security](docs/authentication-security.md).

Never commit real passwords, secrets or `.env` files.

## Documentation

| Read this | To learn about |
|---|---|
| [processx.md](processx.md) | Current state, rules, known gaps and next steps |
| [ARCHITECTURE.md](ARCHITECTURE.md) | How a request flows through the system |
| [API_DOCUMENTATION.md](API_DOCUMENTATION.md) | Every endpoint and who may use it |
| [docs/database/](docs/database/DATABASE.md) | Tables, rules and migrations |
| [docs/authentication-security.md](docs/authentication-security.md) | Sign-in, cookies, CSRF, rate limits and permissions |
| [PROJECT.md](PROJECT.md) | Product scope and goals |
| [docs/project/roadmap.md](docs/project/roadmap.md) | What comes next |
| [PROGRESS.md](PROGRESS.md) | Dated work log |
