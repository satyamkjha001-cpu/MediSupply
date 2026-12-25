# Authentication Security

## Session cookies

The backend authenticates users only from the access cookie:

- Development: `ms_access`
- Production: `__Host-ms_access`

The access cookie is HttpOnly and has `Path=/`, `SameSite=Lax`, and a 15-minute
maximum age. It is Secure in production. The JWT lifetime is also restricted to
15 minutes, so the browser cookie and token lifetime stay aligned.

The frontend must not read or store the access token. The token is not returned
in authentication JSON; it is delivered only through `Set-Cookie`.

## Trusted origins

`FRONTEND_ORIGIN` explicitly defines the trusted Next.js origin. Development
defaults to `http://localhost:3000`; production requires an HTTPS origin. CORS
allows this exact origin, permits credentialed requests, and does not use a
wildcard origin.

## CSRF strategy

Authenticated state-changing requests use a double-submit CSRF cookie plus header:

1. Successful login creates a readable, non-HttpOnly `ms_csrf` cookie in
   development or `__Host-ms_csrf` in production.
2. The frontend reads this cookie and sends it as `X-CSRF-Token`.
3. The server verifies the cookie/header pair with a constant-time comparison.
4. The server also verifies a browser `Origin` header against
   `FRONTEND_ORIGIN` when it is present.

The CSRF cookie is not a substitute for JWT verification or authorization. It
uses the same 15-minute lifetime and security attributes as the access session.
Public login, registration, and logout are exempt from the token requirement.
Login cannot require a token that is issued only after authentication;
registration is also unauthenticated. Logout only clears the browser's
short-lived cookies and is repeatable. For browser requests, the explicit
trusted-origin CORS policy rejects foreign origins even on these public
endpoints. These exemptions do not disable authentication or role checks on
other routes.

This strategy is intended for the same-origin/browser deployment described here.
API clients that cannot preserve both cookies and send the Origin/CSRF headers
must not be treated as authenticated browser sessions.

For production deployment, the Next.js server proxies `/api` to the backend
through `BACKEND_API_ORIGIN`. The browser therefore uses the frontend origin for
authentication requests rather than a separate API hostname. This is required
for `__Host-` cookies: they are host-only and cannot be shared across
subdomains. `FRONTEND_ORIGIN` must still identify the frontend browser origin.

## Email verification and password reset

Registration emails a verification link, and login requires a verified address.
`server/src/modules/auth/services/account-token.service.js` handles both flows.

- Tokens are 32 random bytes. Only a SHA-256 hash is stored, in `user_tokens`.
- Verification links last 24 hours and reset links 1 hour. Each works once.
- A new link replaces the old one. At most one is issued per minute for each
  account and purpose.
- The token follows `#` in the link, so browsers never send it to a server in a
  URL or `Referer`. The page posts it in the request body.
- The verification page needs a click, so mail scanners cannot use up the link.
- A reset also verifies the address, cancels the account's other links and sets
  `users.password_changed_at`. Sessions issued before that time are rejected.

**No mail provider is connected.** `server/src/utils/mailer.js` prints emails to
the server log outside production. In production it refuses with `503` instead,
because a logged link would give access to the account. Connect a provider in
that file before going live.

## Rate limits

`server/src/modules/auth/middleware/auth-rate-limit.middleware.js` sets the limits.

| Action | Counted by | Limit |
|---|---|---|
| Failed sign-in | IP address and account together | 5 in 15 minutes |
| Failed sign-in | IP address | 30 in 15 minutes |
| Failed sign-in | Account, from any address | 50 in 15 minutes |
| Request a verification or reset link | IP address | 20 an hour |
| Request a verification or reset link | Account, per kind of link | 5 an hour |
| Register | IP address | 20 an hour |

- The window starts at the first attempt. Over the limit, even the correct
  password gets `429` until it ends.
- A correct password clears the address-and-account counter and does not count
  towards the others. A password reset also lifts the account's sign-in limits.
- Unknown accounts are limited in the same way, so limits reveal nothing.
- The strict limit needs both address and account, so a stranger cannot easily
  lock someone out. An attacker using several addresses still can, for up to 15
  minutes, by reaching the 50-attempt limit.
- Counters are in PostgreSQL, shared by all API processes. IPv6 addresses are
  counted per /64 network.

### Trusted proxies

The browser reaches the API through Next.js, which does not add the visitor's
address and passes on any `X-Forwarded-For` header unchanged. In production,
put a reverse proxy or load balancer in front of Next.js that **appends or
overwrites** `X-Forwarded-For` with the real address.

`TRUSTED_PROXIES` lists the proxies whose header the API believes: the address of
the Next.js server and of any proxy between it and the visitor. It is required in
production and defaults to `loopback` in development. Use `none` only when
browsers connect to the API directly.

When a trusted proxy sends no visitor address, as in local development, the
address is unknown and only the account limits apply.

## Logout

`POST /api/auth/logout` clears both access and CSRF cookies with matching names,
path, Secure, and SameSite attributes. Clearing a stateless JWT cookie does not
invalidate a copied JWT. Refresh-token rotation is not implemented.

## Bearer compatibility

Bearer authentication was removed from `authenticateUser`. Existing browser code
that stores a token in localStorage or adds an `Authorization: Bearer` header
will no longer authenticate after the frontend migration is completed. The
active project contains no Bruno request or route using Bearer authentication;
the remaining shared-user login helper is not connected to an API route.

## Platform roles and organization authorization

The PostgreSQL `users.platform_role` column is constrained to `buyer`,
`supplier`, or `admin`. The additive migration defaults existing accounts to
`buyer`; a trusted database operator must explicitly provision the first admin.
`POST /api/auth/register` rejects unknown fields, including `platform_role`.
Subsequent role changes use `PATCH /api/users/:id/platform-role`, which requires
an authenticated admin and accepts only those three values. The role is read
from PostgreSQL on each authenticated request rather than trusted from JWT
claims.

Platform role is separate from organization membership and organization
verification:

- `organization_members` determines whether the authenticated user is an
  active member and whether they are an owner, organization admin, or member.
- `organization_verifications` stores separate buyer/supplier verification
  states for an organization.
- A request-supplied organization ID is only a resource selector. Middleware
  verifies membership using the authenticated `req.user.id`; the supplier
  onboarding service repeats existing-organization membership checks inside
  its transaction.

The current mounted-route policy is:

| Route group | Enforcement |
|---|---|
| `/api/organizations` collection/search routes | Admin only |
| Create organization | Buyer; atomically creates active owner membership and pending buyer verification |
| `GET /api/organizations/mine` | Authenticated user; returns only active organization memberships |
| Buyer capability association | Buyer owner/admin member; membership is checked again inside the transaction |
| Read organization by ID | Active organization member or admin; foreign organization access is concealed with 404 |
| Update organization | Buyer owner/admin membership or platform admin |
| Delete organization | Platform admin only |
| Pending verification queue and approve/reject | Platform admin only; reviewers cannot be members of the reviewed organization |
| Verification details and document access | Active organization owner/admin member or platform admin |
| Verification document upload | Matching buyer/supplier platform role and active owner/admin membership |
| Product catalog reads | Public |
| Product catalog writes | Authenticated platform admin |
| Supplier discovery | Authenticated buyer/admin; collection queries return approved suppliers only |
| Supplier detail/listing reads | Buyer/admin can read approved supplier data; supplier users can read only a supplier organization they actively belong to |
| Supplier profile changes | Supplier owner/admin membership or platform admin |
| Supplier product listing writes | Supplier owner/admin membership and approved verification, or platform admin |
| User profile routes | Authenticated user may access/update only their own record |
| Platform-role assignment | Authenticated platform admin |

Supplier onboarding creates a new organization with active owner membership
and pending supplier verification. Attaching an existing organization requires
active owner/admin membership and is checked both in middleware and in the
database transaction.

Verification documents are uploaded as `multipart/form-data` using the
`document` field. Only PDF, JPEG, and PNG signatures are accepted; the maximum
file size is 10 MiB. Files use generated storage keys, are stored outside the
web root, and are never exposed through public static URLs. Every document
download resolves the organization-verification link and rechecks the
authenticated user's owner/admin membership or platform-admin role. A
foreign organization/document lookup returns `404`.

Only pending applications can be reviewed. Approval requires at least one
submitted document. Rejection requires a 10-1000 character reason. An
administrator who belongs to the target organization cannot approve or reject
it, even if they have the platform admin role. Clients cannot set verification
status directly. A rejected application is resubmitted only when an authorized
owner/admin uploads a new document; that transition clears the current review
fields and returns the application to pending. Existing documents are retained.

The existing `organization_verifications` row stores current status and
reviewer identity/time. Because it is unique per organization and role,
historical decisions and resubmissions are recorded in the existing
`audit_logs` table in the same transaction. No schema migration was needed.

Development uses a private filesystem directory outside the web root.
Production uploads are disabled with `503` until `DOCUMENT_STORAGE_PATH` is
configured to a private, persistent volume. No cloud object-storage provider
or credentials are configured. There is no general-purpose document or
audit-log query API.

RFQ and quotation routes are mounted and check active membership and supplier
approval in their services; see [API documentation](../API_DOCUMENTATION.md).

**Authorization limits:** There is no buyer directory API, and NDA rules do not
exist yet. An initial admin must be bootstrapped by a trusted database operator.

## Frontend integration

The centralized frontend API client uses `credentials: "include"`. Login is
exempt from CSRF validation and successful authentication issues both cookies.

The existing auth context calls `/api/auth/me` during provider initialization
and stores only the public user object in React state. It exposes loading,
authenticated, unauthenticated and error states.

For state-changing authenticated requests, the API client reads `ms_csrf` or
`__Host-ms_csrf` and sends it as `X-CSRF-Token`. Login, registration and logout
are not required to send this header.
