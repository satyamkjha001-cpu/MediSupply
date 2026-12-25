# MediSupply Project Context and Progress

> This is a dated work log. For the current state, read
> [processx.md](processx.md) and
> [implementation status](docs/project/implementation-status.md).

## A. Project Overview

MediSupply is a B2B pharmaceutical procurement platform. The frontend uses
Next.js 16, React 19, TypeScript, Tailwind CSS, and the App Router. The backend
uses Node.js, Express, PostgreSQL, HttpOnly JWT cookies, and CSRF protection.
Frontend development uses `http://localhost:3000`; the backend is available at
`http://localhost:4800/api`.

## B. Completed Tasks

- [x] Buyer RFQ listing page at `/dashboard/rfqs`.
- [x] Buyer organization selector using the authenticated `/organizations/mine`
  response.
- [x] RFQ list service and paginated backend response types.
- [x] RFQ loading, error, empty, refresh, and organization states.
- [x] Added verified `/organizations/:organizationId/rfqs` endpoint definitions.
- [x] Buyer RFQ creation page at `/dashboard/rfqs/create`.
- [x] Dynamic RFQ item entries with add/remove support.
- [x] Frontend RFQ creation validation and CSRF-aware API service integration.
- [x] Listing-page create action and fallback creation success notice.
- [x] Buyer RFQ details page at `/dashboard/rfqs/[id]`.
- [x] RFQ listing titles link to each API-returned RFQ ID.
- [x] RFQ status display is consistent in the listing and details pages.
- [x] The status badge includes a distinct cancelled status style.
- [x] Backend RFQ edit and lifecycle operations implemented.
- [x] Backend RFQ private invitations and supplier discovery implemented.
- [x] Backend RFQ activity audit and in-app notification foundation implemented.
- [x] RFQ edit, supplier discovery, notifications, and lifecycle frontend
  surfaces implemented.
- [x] Backend quotation module implemented for create, draft editing, revisions,
  submission, withdrawal, buyer listing/comparison, acceptance, rejection,
  decision history, audit, and notifications.
- [x] Additive quotation decision migration applied.

## C. Current Implementation

- **Current phase:** Buyer RFQ management.
- **Current task:** Complete RFQ milestone implemented across backend and frontend.
- **Quotation phase:** Backend implementation complete and integration-tested.
- **Files created or modified:**
  - `frontend/src/app/(dashboard)/dashboard/rfqs/page.tsx`
  - `frontend/src/app/(dashboard)/dashboard/rfqs/create/page.tsx`
  - `frontend/src/app/(dashboard)/dashboard/rfqs/[id]/page.tsx`
  - `frontend/src/app/(dashboard)/dashboard/rfqs/[id]/edit/page.tsx`
  - `frontend/src/app/(dashboard)/dashboard/rfqs/discover/page.tsx`
  - `frontend/src/app/(dashboard)/dashboard/notifications/page.tsx`
  - `frontend/src/components/common/status-badge.tsx`
  - `frontend/src/config/navigation.ts`
  - `frontend/src/features/rfqs/services/rfq.service.ts`
  - `frontend/src/lib/api/endpoints.ts`
  - `frontend/src/types/rfq.ts`
  - `frontend/src/types/common.ts`
  - `frontend/src/app/(dashboard)/dashboard/[...section]/page.tsx`
  - `server/src/modules/rfqs/routes/rfq.routes.js`
  - `server/src/modules/rfqs/controllers/rfq.controller.js`
  - `server/src/modules/rfqs/services/rfq.service.js`
  - `server/src/modules/rfqs/queries/rfq.queries.js`
  - `server/src/modules/rfqs/validators/rfq.validator.js`
  - `server/db/migrations/20261209_add_rfq_notifications.sql`
  - `server/db/migrations/20261209_add_quotation_decisions.sql`
  - `server/src/modules/quotations/routes/quotation.routes.js`
  - `server/src/modules/quotations/controllers/quotation.controller.js`
  - `server/src/modules/quotations/services/quotation.service.js`
  - `server/src/modules/quotations/queries/quotation.queries.js`
  - `server/src/modules/quotations/validators/quotation.validator.js`
  - `server/tests/integration/quotation-workflow.test.js`
  - `PROGRESS.md`
- **Implementation details:** The page loads active memberships, selects the first
  buyer organization, requests `/organizations/:organizationId/rfqs` with
  credentials and pagination, and renders returned RFQ records. It uses existing
  shell, card, table, pagination, status badge, loading, error, and empty-state
  components. The creation page validates organization selection, title,
  description, delivery location, currency, future submission deadline, and
  1–100 item records. Each item requires a product name and positive quantity;
  optional unit and JSON-object specifications are validated before submission.
  Submission uses the existing credentialed API client and CSRF mutation
  handling, prevents duplicate submissions while pending, and uses a valid
  returned RFQ ID for the details route or falls back to the listing with a
  success notice.
  The details page reads the route ID, validates that it is a positive integer,
  and calls `GET /rfqs/:id` through the existing credentialed API client.
  The backend response is unwrapped by reading `response.data`; missing IDs,
  `404` responses, network/API errors, loading, and item-empty states are handled
  separately. Details show RFQ metadata and items from `items`, including
  `product_id`, `product_name`, `required_quantity`, `unit`, and
  `specifications` when present.
- **Verification:** `npx tsc --noEmit` passed. `npm run lint` passed.
  `npm run build` passed and generated `/dashboard/rfqs/create`.
  A direct unauthenticated `POST /api/organizations/1/rfqs` check returned
  `401`, confirming authentication protection; authenticated submission and
  browser navigation were not performed.
  `npm run build` also passed and generated `/dashboard/rfqs/[id]`.
  A direct unauthenticated `GET /api/rfqs/1` check returned `401`, confirming
  authentication protection; authenticated details retrieval was not performed.

## D. Pending Tasks

- [x] Implement RFQ creation form and dynamic item fields.
- [x] Implement RFQ details page.
- [x] Add RFQ status display after backend lifecycle support was verified.
- [ ] Add authenticated browser end-to-end coverage for login and complete RFQ flows.
- [x] Add RFQ-specific integration tests for lifecycle transitions, visibility,
  invitations, activity, and notifications.
- [ ] Configure a private persistent production document volume.
- [x] Finalize quotation state schema and implement the quotation module.
- [x] Implement quotation frontend workflows.
- [ ] Browser-test buyer quotation listing, comparison, and decisions with a
  usable buyer account.

## E. API Integration Status

| API | Status | Notes |
|---|---|---|
| Login | Working | Existing frontend auth integration; browser E2E not run. |
| Auth Me | Working | Existing frontend session restoration; browser E2E not run. |
| Logout | Working | Existing frontend logout integration; browser E2E not run. |
| RFQ List | Implemented | Authenticated API listing and organization authorization pass RFQ integration tests; buyer browser flow remains unverified. |
| RFQ Create | Implemented | Draft creation and returned data are covered by RFQ integration tests; buyer browser submission remains unverified. |
| RFQ Details | Implemented | API visibility checks pass; supplier browser opened a published RFQ detail page. |
| RFQ Edit | Implemented | API edit and item replacement are covered by RFQ integration tests. |
| RFQ Lifecycle | Implemented | Publish, close, and cancel transitions are covered by RFQ integration tests; buyer browser lifecycle remains unverified. |
| Supplier RFQ Discovery | Implemented | Supplier API discovery is covered by integration tests and a published RFQ was opened in the supplier browser. |
| RFQ Invitations | Implemented | Invitation authorization and duplicate handling pass RFQ integration tests. |
| RFQ Activity | Implemented | Activity retrieval is covered by RFQ integration tests. |
| Notifications | Implemented | Notification persistence and retrieval are covered by RFQ integration tests. |
| Quotations Supplier Create/Submit | Working | Supplier create, draft edit, revision, submit, and withdraw routes are implemented and covered by isolated integration tests. |
| Quotations Buyer List/Compare | Working | Buyer owner/admin RFQ quotation list and comparison routes are implemented and covered by isolated integration tests. |
| Quotations Accept/Reject | Working | Submitted-version accept/reject routes, persisted decisions, awards, and RFQ awarded state are implemented and integration-tested. |

## F. Known Issues

- Supplier quotation browser verification passed; buyer quotation UI and
  broader authenticated RFQ browser flows remain unverified.
- RFQ listing, creation, edit, lifecycle, visibility, invitations, activity,
  and notification behavior pass the backend integration suite. Buyer browser
  flows remain unverified; supplier discovery and published RFQ details were
  exercised as part of the quotation browser flow.

## G. Next Task

Implemented the Quotations frontend workflow on top of the verified backend:
supplier organization selection, RFQ offer creation, draft save, revision,
submit, and withdraw actions; buyer RFQ quotation listing, submitted-quotation
comparison, accept/reject decisions, loading/error/empty states, and decision
history. Manual supplier browser verification passed. Buyer browser
verification remains open because no usable buyer login credential was
available; buyer API behavior and authorization passed integration tests.

## H. Development Decisions

- RFQ listing is implemented as a dedicated static App Router page rather than
  the existing dashboard section placeholder.
- RFQ API access stays behind `/api` frontend rewrites and the shared credentialed
  API client.
- Pagination names are normalized at the RFQ service boundary from backend
  `total`/`totalPages` fields to the page's existing pagination component.
- RFQ item specifications are entered as JSON text and validated as a plain
  object before the existing API client serializes the create payload.
- RFQ details use the backend `ApiResponse.data` envelope and the actual
  `items` array returned by `getRfqByIdQuery`. Missing product names display
  the returned product ID reference instead of invented catalog data.
- **Lifecycle status:** RFQ create/edit/list/detail, publish, close/cancel,
  private invitations, and supplier discovery are implemented and covered by
  RFQ integration tests. The buyer browser flow remains unverified.
- **Verification:** The complete backend suite passes 40/40. Frontend type
  checking, lint, and production build pass after the quotation updates. A
  supplier browser session opened a published RFQ and completed quotation
  creation and recovery.
- **RFQ milestone implementation:** Draft edit replaces RFQ items transactionally;
  lifecycle transitions enforce draft/published/closed/cancelled rules; private
  invitations require approved supplier organizations and are unique per RFQ and
  supplier; supplier discovery exposes only published public RFQs or published
  private RFQs with an invitation; RFQ activity is written to `audit_logs`; and
  invitation notifications are stored in the new `notifications` table.

## Historical Quotation Architecture Audit

The following audit records the state before the quotation backend and frontend
were implemented. The verification sections below contain the current status.

### Status at the time of the audit

- RFQ backend routes, edit/lifecycle operations, private invitations, supplier
  discovery, activity, and notification APIs have been implemented and isolated
  API/database integration tests pass.
- The organization RFQ-list IDOR was fixed with route and service membership
  checks.
- No authenticated browser E2E quotation workflow has been executed.
- No quotation routes, controllers, services, queries, or validators exist in
  `server/src/modules/quotations/`.
- No quotation feature service or quotation UI page exists. The frontend has
  only `src/types/quotation.ts`, navigation placeholders, and the dashboard
  catch-all placeholder.

### Existing quotation database relationships

- `quotations` has one row per RFQ/supplier pair through
  `UNIQUE(rfq_id, supplier_organization_id)`. It links to `rfqs`,
  `organizations`, and `users(created_by)`.
- `quotation_versions` has one version row per quotation/version number through
  `UNIQUE(quotation_id, version_number)`. It links to `users(created_by)`.
- `quotation_items` links a version to an RFQ item and prevents duplicate
  RFQ-item entries per version through
  `UNIQUE(quotation_version_id, rfq_item_id)`. Positive quantity and non-negative
  unit price constraints exist.
- `rfq_awards` links an RFQ to a quotation version and awarded user. Its live
  constraints allow `awarded` or `revoked` only.
- Live `quotation_versions.status` is constrained to `draft`, `submitted`, or
  `withdrawn`. The frontend `QuotationStatus` also names `revised`, `accepted`,
  and `rejected`, which are not persisted statuses in the live constraint.
- `quotation_items` and `quotation_versions` preserve one record for each
  submitted revision only if the implementation creates a new version and
  copies historical line items transactionally.

### Missing backend functionality

- Mountable quotation router and module.
- Create quotation and initial version transaction.
- List versions and retrieve one quotation.
- Submit and revise versions.
- Withdraw a supplier quotation/version.
- Buyer quotation list/comparison for an RFQ.
- Accept/reject quotation decisions.
- Award transaction updating RFQ and award records.
- Authorization for RFQ access, supplier ownership, buyer ownership, and private
  invitations.
- Invalid ID and strict item validation.
- Activity/audit and notification generation for quotation events.

### Missing frontend functionality

- Supplier create/revise/submit/withdraw quotation form.
- Buyer received-quotation list and comparison view.
- Buyer accept/reject controls.
- Quotation version history.
- Loading, error, empty, and unauthorized states.
- Dedicated supplier/buyer routes rather than the `/dashboard/quotations`
  placeholder.

### Required schema changes

No migration is required for the basic table relationships or revision storage,
because `quotations`, `quotation_versions`, `quotation_items`, and `rfq_awards`
already exist. A migration is required before implementing buyer decision states
unless decisions are represented exclusively through `rfq_awards`:

1. Decide whether quotation version status will extend to `accepted`,
   `rejected`, and `revised`, or whether only `draft/submitted/withdrawn` remains
   and decisions are stored separately.
2. Add a unique active award constraint or unique partial index if only one
   active award per RFQ is permitted.
3. Add a unique/partial constraint for a single current/submitted version if
   the implementation needs database-enforced current-state semantics.
4. Consider indexes for `quotations(rfq_id)`, supplier ownership queries, version
   lookup, and award lookup before production scale. The current schema already
   has several relevant indexes.

### Proposed API endpoint shape

- `POST /api/rfqs/:id/quotations`
- `GET /api/rfqs/:id/quotations`
- `GET /api/quotations/:id`
- `GET /api/quotations/:id/versions`
- `POST /api/quotations/:id/versions`
- `POST /api/quotations/:id/versions/:versionId/submit`
- `POST /api/quotations/:id/versions/:versionId/withdraw`
- `POST /api/rfqs/:id/quotations/:quotationId/accept`
- `POST /api/rfqs/:id/quotations/:quotationId/reject`
- `GET /api/rfqs/:id/activity`

The proposal is not implemented and must be validated against repository
conventions before coding. It omits award and notification routes until the
decision-state migration is finalized.

### Authorization risks

- Any quotation lookup must verify supplier organization membership or buyer
  ownership, not just `platform_role`.
- Public RFQ access cannot itself authorize quotation submission; the supplier
  must pass approved supplier verification and, for private RFQs, an active
  invitation.
- Buyer quotation lists must be constrained to the RFQ-owning organization.
- Direct quotation/award/version IDs must never substitute for RFQ ownership
  or supplier ownership checks.
- Accept/reject and award operations must be buyer-owner-only and transactionally
  enforce published/open RFQ and submitted quotation-version states.
- Awarding must prevent duplicate active awards and prevent closing or awarding
  an already cancelled/closed RFQ.

### Implementation sequence

1. Finalize quotation decision-state rules and schema constraints.
2. Implement services and transactions for create, versioning, submit, and
   withdraw.
3. Add RFQ visibility and supplier authorization checks.
4. Implement buyer list/comparison and accept/reject/award endpoints.
5. Add audit and notification records.
6. Implement supplier and buyer frontend workflows.
7. Add isolated quotation integration/security tests and browser verification.
## Quotation Backend Verification

- **Database migration:** `20261209_add_quotation_decisions.sql` was applied.
 It adds `quotation_decisions` with accepted/rejected history and a partial
 unique index enforcing one active award per RFQ.
- **Supplier operations:** PASS in isolated integration fixtures:
 create, duplicate prevention, draft editing, submit, revision, historical
 version preservation, withdrawal, and supplier-owned quotation access.
- **Buyer operations:** PASS in isolated integration fixtures:
 owner-scoped listing, comparison, rejection decision persistence, acceptance,
 award creation, and RFQ awarded-state update.
- **Authorization:** PASS in isolated integration fixtures:
 unauthenticated requests, unrelated buyer/supplier access, private RFQ
 restrictions, invalid IDs, and multiple award prevention.
- **Backend tests:** PASS
 - `cd server && node --test tests/integration/quotation-workflow.test.js`
 - 5 quotation integration subtests passed.
 - `cd server && npm test`
 - 40 tests passed, 0 failed.
 - RFQ and quotation backend syntax and module-loading checks passed.
- **Browser/frontend verification:** PARTIAL
 - Supplier browser flow passed for RFQ navigation, quotation creation,
   reload recovery, draft edit/save, submission, revision, and version history.
 - Buyer browser flow was not run because no buyer login credential was
   available; buyer actions and authorization are covered by API integration.
- **Known limitations:** Acceptance and rejection are stored in
 `quotation_decisions`, not as quotation-version statuses. Buyer UI remains
 unverified in a browser.

- **Database migration:** `20261209_add_rfq_notifications.sql` was applied to
  the development PostgreSQL database. It adds a notification table and unread
  recipient indexes. No RFQ invitation or RFQ table migration was needed because
  those tables and constraints already exist.

## Quotation Frontend/API Verification

- Frontend endpoint paths match the mounted quotation routes and their
  `ApiResponse.data` envelopes.
- The create endpoint returns `latest_version`, not a `versions` array. The
  frontend now fetches quotation details after creation before rendering
  version history.
- `GET /api/rfqs/:id/quotations/mine?supplier_organization_id=...` returns
  `null` when no quote exists or the supplier's complete quotation history and
  item data when one exists. It requires supplier role and active organization
  membership; mutation endpoints retain approved-verification checks.
- Reloading the supplier RFQ quotation page restored the existing draft and
  latest version without creating a duplicate. Submitted versions and a later
  draft/submitted revision remained visible in version history.
- A browser create attempt exposed that `lead_time_days: null` was rejected
  despite being an explicitly nullable frontend value. The validator now
  accepts `null`; the focused and full backend suites pass with that case.
- Supplier/buyer RFQ context controls are disabled during in-flight requests,
  and buyer results are cleared before loading another RFQ to prevent stale
  results from being shown under the new selection.
- Supplier create/edit/revise/submit/withdraw mutations require active
  membership and current approved supplier verification. A regression test
  verifies pending verification blocks submission.
- Buyer list/compare/decision routes require the buyer platform role and
  owner/admin membership in the RFQ's buyer organization. Supplier routes
  require the supplier platform role and services check active membership.
- `cd server && node --test tests/integration/quotation-workflow.test.js`:
  5 subtests passed, including authorization and workflow operations.
- The quotation integration test now registers server teardown before fixture
  setup and ends its PostgreSQL pool after cleanup; its focused run exits in
  under one second rather than waiting for the pool idle timeout.
- `cd server && npm test`: 40 passed, 0 failed. The earlier observed login
  `500` did not recur; its root cause was not recoverable from that run.
- `cd frontend && npx tsc --noEmit && npm run lint && npm run build`: passed
  after the final UI changes.
- Manual supplier browser verification passed on the local dev server:
  published RFQ response link, creation, page reload restoration, draft save,
  submit, revision, and history. The initial nullable lead-time 400 was fixed
  and the browser create then succeeded.
- Buyer list/comparison/accept/reject/decision-history and authorization
  passed through integration tests, but buyer UI was not browser-tested because
  no usable buyer credential was available.
- The temporary browser fixture (RFQ, quotation, users, organizations, and
  related records) was removed transactionally and its exact identifiers were
  verified absent afterward.
- Next.js dev emitted instant-navigation diagnostics while rendering routes;
  they did not prevent the tested supplier quotation page from rendering.

## Historical RFQ E2E Testing (2026-12-09)

- **Environment readiness:** PASS
  - PostgreSQL was reachable through the backend connection.
  - The backend process was running and `/api/health` returned HTTP 200.
  - The frontend process was running on port 3000.
  - `/dashboard/rfqs` and `/dashboard/rfqs/create` returned HTTP 200.
  - The frontend `/api/health` rewrite returned HTTP 200.
  - Development cookie configuration uses HttpOnly `ms_access` and readable
    `ms_csrf` cookies. Mutating request CSRF validation remains enabled.
- **Authentication test:** BLOCKED
  - The database contains buyer accounts and two buyer organization memberships,
    but no login credentials were available for a real buyer session.
  - The repository test-session value did not produce an authenticated
    `/api/auth/me` response.
  - This earlier RFQ-only attempt created no account or fixture data. The later
    quotation-specific supplier browser run used a temporary fixture that was
    removed after verification.
- **RFQ listing:** PASS
  - Authenticated isolated integration created and listed a buyer RFQ.
- **RFQ creation:** PASS
  - Authenticated isolated integration created draft public and private RFQs.
- **Persistence verification:** PASS
  - RFQ metadata, items, lifecycle changes, invitations, activity, and
    notifications were verified in PostgreSQL through API and direct DB reads.
- **Details page:** PASS
  - Public RFQ and invited private RFQ detail authorization passed.
- **Unauthenticated listing request:** PASS
  - `GET /api/organizations/1/rfqs` returned 401.
- **Unauthenticated details request:** PASS
  - `GET /api/rfqs/1` returned 401.
- **Unauthenticated creation request:** PASS
  - `POST /api/organizations/1/rfqs` returned 401.
- **Invalid RFQ ID:** NOT TESTED
  - An authenticated session is required to reach RFQ details validation.
- **Invalid form data:** NOT TESTED
  - An authenticated buyer session and CSRF token are required.
- **Buyer organization authorization:** NOT TESTED
  - No authorized buyer credentials or alternate account were available.
- **Bugs found:** 1 security defect
  - Organization RFQ listing lacked service and route membership authorization.
- **Fixes made:** 1
  - Added active owner/admin organization membership middleware and a
    service-level membership check for the organization RFQ list endpoint.
- **Verified frontend checks:** PASS
  - `npx tsc --noEmit`, `npm run lint`, and `npm run build` passed.
- **Authenticated RFQ creation and retrieval:** NOT TESTED
  - They could not be proven without a real usable buyer login or session.
- **RFQ milestone verification:** PASS for isolated API/database integration
  - `cd server && node --test tests/integration/rfq-workflow.test.js`: PASS,
    6 RFQ subtests passed.
  - `cd server && npm test`: PASS, 35 tests passed.
  - `cd frontend && npx tsc --noEmit`: PASS.
  - `cd frontend && npm run lint`: PASS.
  - `cd frontend && npm run build`: PASS.
  - RFQ backend modules passed syntax and app-loading checks.
  - Development notification migration was applied successfully.
  - Unauthenticated lifecycle, activity, discovery, and notification probes
    returned 401 where authentication is required.
- **Security fix:** PASS
  - Fixed organization RFQ listing IDOR by adding active owner/admin membership
    middleware and a matching service-level membership check.
- **Authenticated browser flow:** BLOCKED
  - No real buyer/supplier login credentials or browser session were available.
  - Frontend routes and build were verified; browser interaction was NOT TESTED.

**Status date:** 2026-12-09
**Active branch:** `migration/nextjs` (verified during this task)

## Product and objective

MediSupply is a B2B pharmaceutical procurement platform intended to connect
buyers and suppliers. The long-term product includes verified organizations,
product catalogs, RFQs, quotations, NDAs, documents, and auditability. Only the
features explicitly listed below as implemented should be treated as available;
the presence of database tables or frontend navigation does not mean a workflow
is complete.

## Current architecture

- **Backend:** Node.js, Express 5, JavaScript ES modules, PostgreSQL through
  `pg`, Argon2id through `argon2`, and JWT signing/verification through `jose`.
- **Frontend:** Next.js 16 App Router, React 19, TypeScript, Tailwind CSS.
- **Database:** PostgreSQL is the source of truth. SQL is issued through the
  shared pool in `server/src/config/database.js`; no ORM is in use.
- **Development URLs:** frontend `http://localhost:3000`; backend API
  `http://localhost:4800/api`.
- **Browser API path:** frontend requests use `/api`; `frontend/next.config.ts`
  rewrites it to `BACKEND_API_ORIGIN` (defaults to `http://localhost:4800`).
  There is no separate API-token exchange or browser-visible backend hostname.

### Directory responsibilities

```text
server/src/
  app.js, server.js                 Express setup and startup
  config/                           environment, cookies, PostgreSQL pool
  middleware/                       authentication, CSRF, errors, RBAC
  modules/auth/                     registration, login, logout, /me
  modules/users/                    self-service profile and admin role change
  modules/organizations/            organization CRUD and membership setup
  modules/products/                 shared product catalog
  modules/suppliers/                supplier registration, discovery, listings
  routes/index.routes.js             mounted API modules
  utils/                             JWT, password, errors, constants
server/db/migrations/                additive SQL migrations
server/tests/                        Node test-runner unit/integration tests
frontend/src/
  app/                               App Router pages and layouts
  components/                        existing design system and dashboard shell
  contexts/auth-context.tsx          browser session state and actions
  lib/api/                           centralized credentialed API client
  lib/auth/                          CSRF-cookie reader and related helpers
  types/                             frontend API and model types
```

## Authentication and browser session

**Implemented:** registration, login, logout, and `GET /api/auth/me`. Public
registration accepts first name, last name, email, password, and optional phone;
it never accepts a platform role. Passwords are hashed with Argon2id. The
backend loads the current role from PostgreSQL for each authenticated request.
Registration creates the account but does not start a session. Login sets the
access and CSRF cookies; the frontend auth context updates from the login
response. A page refresh restores the session through `/api/auth/me`, and
logout clears React session state only after the backend confirms cookie
clearing.

The backend issues a 15-minute JWT only as an HttpOnly cookie (`ms_access` in
development, `__Host-ms_access` in production). The browser does not read or
store the JWT. A readable double-submit CSRF cookie (`ms_csrf` or
`__Host-ms_csrf`) is sent as `X-CSRF-Token` on authenticated mutations. Login,
registration, and logout are exempt from the CSRF token requirement; trusted
origin CORS and backend authentication/authorization still apply as appropriate.
Production cookies are host-only; `__Host-` cookies are not shared across
subdomains.

The frontend API client in `frontend/src/lib/api/client.ts` includes
`credentials: "include"`, normalizes HTTP errors, and adds the CSRF header for
protected mutations. The auth provider in `frontend/src/contexts/auth-context.tsx`
restores session state through `/api/auth/me`, keeps only public user data in
React state, and exposes login/logout actions. Logout clears local auth state
only after backend confirmation; failure remains visible and retryable.

The login and registration pages are implemented at
`frontend/src/app/(auth)/login/page.tsx` and
`frontend/src/app/(auth)/register/page.tsx`. Dashboard routes use the auth
context and preserve the existing dashboard shell. These browser flows have
not been covered by automated end-to-end tests.

## Database and authorization model

Organizations are separate from users. `organization_members` links users to
organizations with an active status and membership role (`owner`, `admin`, or
`member`). `organization_verifications` records buyer/supplier verification
independently for each organization and role.

The additive migration
`server/db/migrations/20261207_add_platform_role.sql` adds the constrained
`users.platform_role` value (`buyer`, `supplier`, or `admin`) with a safe
`buyer` default for existing accounts. A trusted database operator must
explicitly promote the initial administrator; ordinary registration cannot
grant privileged roles. `PATCH /api/users/:id/platform-role` is available only
to an authenticated admin for subsequent role assignment.

### Authorization enforced on mounted routes

| Area | Enforced access |
|---|---|
| `/api/organizations` list/search/filter/sort | Admin only |
| `POST /api/organizations` | Buyer; creates active owner membership and pending buyer verification transactionally |
| `GET /api/organizations/mine` | Authenticated user; returns only organizations with their active membership |
| `POST /api/organizations/:id/verifications/buyer` | Buyer owner/admin member; adds buyer verification to an existing organization |
| `GET /api/organizations/:id` | Active member, or admin; non-member access returns 404 |
| `PUT /api/organizations/:id` | Buyer owner/admin membership, or platform admin |
| `DELETE /api/organizations/:id` | Admin only |
| `GET /api/organizations/verifications/pending` | Admin-only review queue |
| `GET /api/organizations/:id/verifications/:roleType` | Organization owner/admin member or platform admin |
| `POST /api/organizations/:id/verifications/:roleType/documents` | Matching buyer/supplier platform role and active organization owner/admin membership |
| `GET .../documents` and `GET .../documents/:documentId/download` | Organization owner/admin member or platform admin; foreign organization resources return 404 |
| `PATCH /api/organizations/:id/verifications/:roleType` | Admin only; rejects self-review and requires a document before approval |
| `/api/products` reads | Public catalog reads |
| Product create/update/delete | Authenticated platform admin |
| Supplier discovery routes | Authenticated buyer/admin; collection queries include approved suppliers only |
| Supplier profile changes/listing writes | Supplier owner/admin membership and supplier role; listing writes require approved verification; platform admin can administer |
| `POST /api/suppliers` | Supplier can create a supplier organization with active owner membership, or attach an existing organization only with owner/admin membership |
| `/api/users/:id` | Authenticated user can access/update only their own profile |
| `/api/users/:id/platform-role` | Admin only |

Organization IDs in a path or request body are selectors, never proof of access.
Membership middleware queries `organization_members` for the verified
`req.user.id`; the supplier-attachment service repeats the membership check
inside its transaction. Organization creation and owner membership are also
transactional.

**Implemented and integration-tested:** buyer and supplier onboarding create
or associate organizations through existing APIs and create pending
verification records. Owner membership and new organization creation remain
transactional. Organization owners/admins can submit and view private PDF,
JPEG, and PNG verification documents (maximum 10 MiB). Only platform admins
can review applications; self-review is rejected, approval requires at least
one document, and rejection requires a reason. Rejected applications can be
resubmitted by uploading a new document. Current review state is stored in
`organization_verifications`; review, resubmission, and document events are
preserved in the existing `audit_logs` table.

Development uses a private filesystem directory outside the web root.
Production uploads remain unavailable until `DOCUMENT_STORAGE_PATH` points to
a private, persistent volume. No cloud object-storage provider or credentials
are configured. No database migration was needed; existing organization,
verification, document, link, and audit tables were reused.

## Mounted API module responsibilities

- `server/src/modules/auth/`: registration, login, logout, and current session.
- `server/src/modules/users/`: own-user profile operations and
  admin-controlled platform-role assignment.
- `server/src/modules/organizations/`: organization CRUD; onboarding,
  owner membership, verification, authorized document handling, admin review,
  and verification audit events.
- `server/src/modules/organizations/services/private-document-storage.js`:
  private development filesystem adapter. Document binaries are never served
  as public static files or by storage key.
- `server/src/modules/products/`: public shared product reads and
  admin-only catalog writes.
- `server/src/modules/suppliers/`: supplier onboarding/discovery and
  organization-scoped supplier product listings.
- `server/src/modules/rfqs/`: buyer RFQ lifecycle, supplier discovery and
  invitations, activity, and organization-scoped authorization.
- `server/src/modules/quotations/`: supplier quotation versions and lifecycle,
  buyer comparison and decisions, and supplier/buyer authorization.
- `server/src/routes/index.routes.js` mounts health, auth, users, organizations,
  products, suppliers, RFQ routes, and quotation routes. Verification document
  and review endpoints are mounted under `/api/organizations`; no general
  purpose documents API, NDA routes, or audit-query routes are mounted.

## Historical validation and testing (organization-verification milestone)

**Executed in this task:**

- `cd server && node --test tests/integration/organization-verification.test.js`:
  8 tests passed.
- `cd server && npm test`: 29 passed, 0 failed.
- `node --check` on the changed backend modules and integration test: passed.
- `cd frontend && npx tsc --noEmit`: passed.
- `cd frontend && npm run lint`: passed.
- `cd server && npm audit --omit=dev`: 0 production dependency vulnerabilities.
- `cd frontend && npm run build`: passed.
- `cd server && npm audit`: reported 2 moderate `minimatch` advisories through
  `nodemon`; the suggested fix requires a forced `nodemon` version change and
  was not applied as part of this feature.
- Browser end-to-end testing was not performed during this earlier milestone.

## Next milestones and known limits

1. Configure a private persistent production document volume or implement a
   separately approved private object-storage adapter.
2. Complete buyer quotation browser verification and authenticated RFQ
   browser flows before documenting those user journeys as end-to-end verified.
3. Add automated browser tests for onboarding, document submission, admin
   review, and existing auth/session behavior when usable test credentials are
   available.

There is no refresh-token rotation or server-side JWT revocation. Logout
clears the browser cookies, but a copied, unexpired stateless JWT cannot be
revoked early. Preserve the existing architecture; do not introduce Supabase,
Prisma, Firebase Auth, browser-stored JWTs, or unrelated auth features.

## Historical milestones retained

### Backend Phase 2A — Shared Organizations and Products

The route/controller/service/validator files were relocated beneath
`server/src/modules/shared/` (since moved up to `server/src/modules/`). Existing mounted prefixes remained
`/api/organizations`, `/api/products`, and `/api/suppliers`; Supplier remains a
separate module and Buyer route source is not mounted. The original source
reorganization was documented as changing no business logic or SQL.

### Frontend Phase 1 — Application shell

The dashboard shell includes responsive grouped navigation, a header/sidebar,
and reusable presentation components. Placeholder routes and sample dashboard
metrics remain presentation-only: they do not represent live procurement data
or backend authorization.
