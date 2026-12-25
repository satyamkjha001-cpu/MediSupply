# Implementation Status

**Last checked:** 2026-12-25

## Completed

- Registration, login, logout and session restoration with HttpOnly cookies.
- Rate limits on sign-in, registration and emailed links.
- Email verification and password reset, with emails printed to the server log.
- Trusted-origin CORS, double-submit CSRF and centralized error handling.
- Platform roles, organization membership and verification checks.
- Buyer and supplier onboarding, private verification documents, admin approval
  and rejection, and resubmission.
- Product catalog API and supplier profile and listing API.
- RFQ drafts, editing, publish, close, cancel, private invitations, supplier
  discovery, activity history and in-app notifications, with frontend pages.
- Quotation drafts, revisions, submit, withdraw, comparison, accept, reject and
  awards, with a frontend page.
- Purchase orders created when a quotation is accepted, with list and detail pages.

## Partially implemented

- **Production document storage:** uploads return `503` until
  `DOCUMENT_STORAGE_PATH` is configured.
- **Email delivery:** no mail provider is connected, so registration and password
  reset return `503` in production.
- **Supplier pages:** buyers see a list only; no profile or listing pages.
- **Browser testing:** the main buyer, supplier and admin pages were checked by
  hand. Rejecting was not, and there are no automated browser tests.

## Not implemented

- Buyer directory API.
- Order confirmation, delivery, payments and invoices.
- NDA management and supplier identity masking.
- General document management and audit-log queries.
- Webhooks and Zoho.
- Refresh tokens and server-side JWT revocation.
- An automated migration runner.

## Verification on 2026-12-25

- `cd server && npm test`: 67 passed, 0 failed.
- `cd frontend && npx tsc --noEmit`, `npm run lint`, `npm run build`: passed.
- [schema.sql](../database/schema.sql) was loaded into an empty PostgreSQL 18
  database and matched the development schema.
