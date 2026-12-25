# MediSupply — Project Process and Context

**Status date:** 2026-12-25  
**Active branch when checked:** `migration/nextjs`

This is the handoff summary for the project. Where it disagrees with the source
code, the code is correct.

## 1. What MediSupply is

MediSupply is a B2B pharmaceutical procurement platform that connects buyers and
suppliers. Its goal is to simplify and digitize procurement in one place, where
businesses discover suppliers, request quotations, compare offers and award them.

A business registers as a buyer, a supplier or both, and each capability is
verified separately.

## 2. How procurement works

| Step | Who | What happens |
|---|---|---|
| 1. Register | User | Creates an account and verifies the email address. New accounts are always `buyer`; an admin can change the role. |
| 2. Onboard | User | Creates an organization and becomes its owner. Verification starts as `pending`. |
| 3. Verify | Owner/admin, platform admin | Uploads documents. An administrator approves, or rejects with a reason. A rejected organization can upload again. |
| 4. Create RFQ | Buyer | Drafts a request with 1–100 items, a deadline, and public or private visibility. |
| 5. Publish | Buyer | Publishes the RFQ. For private RFQs, invites approved suppliers. |
| 6. Discover | Supplier | Approved suppliers see public RFQs and private RFQs they are invited to. |
| 7. Quote | Supplier | Creates a draft with price, quantity, tax and lead time, then submits it. Can revise or withdraw it. |
| 8. Compare | Buyer | Compares each supplier's latest submitted quotation. Older or withdrawn offers cannot be accepted. |
| 9. Decide | Buyer | Accepts one version, which awards the RFQ and creates a purchase order, or rejects versions with an optional reason. The supplier is notified and can still open the RFQ and their quotation, read-only. |
| 10. Order | Both | The order copies the agreed products, prices and tax, and cannot be changed. Both sides see it under Orders. |

RFQ statuses are `draft`, `published`, `closed`, `cancelled` and `awarded`.
Quotation version statuses are `draft`, `submitted` and `withdrawn`. Users get
in-app notifications for invitations and quotation events, and important actions
are written to the audit log.

## 3. What is built

| Area | Backend | Frontend |
|---|---|---|
| Registration, login, session, logout | Done | Done |
| Email verification, password reset | Done; emails only go to the server log | Done |
| Organization onboarding and verification | Done | Done |
| Admin verification review | Done | Done |
| RFQ create, edit, publish, close, cancel | Done | Done |
| Supplier RFQ discovery and invitations | Done | Done |
| Quotations: create, revise, submit, withdraw | Done | Done |
| Quotations: compare, accept, reject | Done | Done |
| Purchase orders: create on acceptance, view | Done | Done |
| Orders: confirmation, delivery, payments, invoices | Not started | Not started |
| Notifications | Done | Done |
| Product catalog | Done | Done; only admins can change it |
| Supplier profiles and listings | Done | List of approved suppliers; no profile or listing pages |
| Buyer directory | Not started | Placeholder |
| NDA management | Not started (table only) | Not started |
| General documents, audit log viewer | Not started | Not started |
| Webhooks, Zoho | Not started (tables only) | Not started |

## 4. Technology

- **Frontend:** Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4.
- **Backend:** Node.js, Express 5, JavaScript ES modules.
- **Database:** PostgreSQL through `pg` with parameterized SQL. No ORM.
- **Security:** Argon2id passwords, `jose` JWTs, HttpOnly cookies, CSRF
  protection, Helmet and an exact-origin CORS policy.
- **Validation:** hand-written validator middleware in each backend module. Zod
  is the intended library but is **not installed or used yet**.

```text
server/
  src/app.js, server.js       Express app and startup
  src/config/                 environment, cookies, database pool
  src/middleware/             authentication, CSRF, roles, errors
  src/modules/health/         health check
  src/modules/auth/           registration, login, session
  src/modules/users/          own profile, platform roles
  src/modules/organizations/  organizations, verification, private documents
  src/modules/products/       shared product catalog
  src/modules/suppliers/      supplier profiles and listings
  src/modules/rfqs/           RFQs, invitations, activity, notifications
  src/modules/quotations/     quotations, versions, decisions, awards
  src/routes/index.routes.js  mounts every module
  db/migrations/              SQL migrations
  tests/                      unit and integration tests
frontend/src/
  app/                        pages and layouts
  components/                 shared UI and dashboard shell
  contexts/                   authentication and organization state
  features/                   feature services and components
  lib/api/                    API client and endpoint list
docs/                         project documentation
```

## 5. Run it locally

You need Node.js and a running PostgreSQL database. For a new database, load
[docs/database/schema.sql](docs/database/schema.sql) first; see
[database setup](docs/database/DATABASE_MIGRATIONS.md).

1. Copy `server/.env.example` to `server/.env` and set `DATABASE_URL` and a
   random `JWT_SECRET` of at least 32 bytes.
2. Copy `frontend/.env.example` to `frontend/.env.local`.
3. In `server/`, run `npm install` and `npm run dev`.
4. In `frontend/`, run `npm install` and `npm run dev`.

The frontend is at `http://localhost:3000` and the API at
`http://localhost:4800/api`. The browser calls `/api` on the frontend, which
Next.js forwards to `BACKEND_API_ORIGIN`.

Emails are not sent yet. After registering, copy the verification link from the
terminal running the API.

## 6. Authentication

- The JWT lasts 15 minutes and is delivered only in an HttpOnly cookie. Browser
  code never reads or stores it.
- `GET /api/auth/me` restores the session after a page load.
- Signed-in changes must send the CSRF cookie value as `X-CSRF-Token`. The
  frontend API client does this automatically.
- New users must open an emailed link before signing in. A password reset signs
  out existing sessions.
- Five wrong passwords block that address for that account for 15 minutes. Link
  requests and registrations are limited too.
- There is no refresh token. Users sign in again after 15 minutes, and logging
  out does not revoke a copied token that has not expired.

Details: [authentication security](docs/authentication-security.md).

## 7. Authorization rules

- **Platform role** (`users.platform_role`): `buyer`, `supplier` or `admin`.
- **Membership role** (`organization_members`): `owner`, `admin` or `member`.
- **Verification** (`organization_verifications`): separate for buyer and supplier.

Rules to keep when adding code:

1. An organization ID sent by the client only selects a resource. Always check
   the signed-in user's active membership.
2. A platform role alone never grants access to an organization's data.
3. Return `404` for another organization's resources, `401` when signed out and
   `403` when signed in but not allowed.
4. Suppliers must be approved to discover RFQs or quote on them.
5. An organization cannot invite itself or quote on its own RFQ.
6. Administrators cannot review an organization they belong to.
7. Unsubmitted quotation drafts are private to the supplier. Buyers never see
   them in lists, versions, activity or notifications.

## 8. Database

The database has 25 tables. All database information is in
[docs/database](docs/database/DATABASE.md): the domain model, full schema,
rebuildable SQL, migrations and open design questions.

## 9. Private documents

Verification uploads accept PDF, JPEG and PNG up to 10 MiB, and the file
signature is checked. Development stores them in `server/private-storage`, which
Git ignores. Production returns `503` until `DOCUMENT_STORAGE_PATH` points to a
private persistent volume.

## 10. Checks

Run on 2026-12-25:

| Check | Result |
|---|---|
| `cd server && npm test` | 67 passed, 0 failed |
| `cd frontend && npx tsc --noEmit` | Passed |
| `cd frontend && npm run lint` | Passed |
| `cd frontend && npm run build` | Passed |
| Browser end-to-end tests | None exist; main buyer, supplier and admin pages checked by hand |

The integration tests need PostgreSQL running. They use the database in
`DATABASE_URL` and delete the rows they create.

## 11. Known gaps

- **No mail provider is connected.** In production, registration and password
  reset return `503` until one is added in `server/src/utils/mailer.js`.
- Rate limits by IP address need a reverse proxy in front of Next.js and
  `TRUSTED_PROXIES` set. Without them only the per-account limits apply.
- Suppliers have no list of their own quotations. They reach an ended RFQ through
  its decision notification or a direct link.
- The Quotations page lists the 100 newest RFQs. Older ones open from their own page.
- The unread count in the header updates on page changes, not live.
- Buyers can accept a quotation after its `valid_until` date. The page marks it as
  expired and warns first, but the API does not refuse it.
- Suppliers do not see the reason a buyer gives for a decision.
- Buyers can create and publish RFQs before their organization is approved.
- Buyers see supplier names on quotations. The planned identity masking needs
  the NDA module.
- Documents, NDA and Settings pages do not exist, so the menu does not link to
  them. Admin Users, Audit Logs and Integrations are placeholders.
- Migrations are applied by hand, with no record of which have run.
- Production document storage is not configured.

## 12. Next steps

1. Connect a mail provider.
2. Decide whether an expired quotation can still be accepted.
3. Decide whether buyer approval is required before publishing an RFQ.
4. Add browser end-to-end tests, including accepting a quotation.
5. Configure production document storage.
6. Build NDA management, including supplier identity masking.

More detail: [API](API_DOCUMENTATION.md), [architecture](ARCHITECTURE.md),
[progress log](PROGRESS.md) and [roadmap](docs/project/roadmap.md).
