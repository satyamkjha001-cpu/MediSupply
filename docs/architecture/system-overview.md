# System Overview

MediSupply is split into `server/` and `frontend/`.

- Backend: Express 5, PostgreSQL `pg`, direct SQL and authentication middleware.
- Frontend: Next.js 16 App Router, React 19, TypeScript and Tailwind.
- Browser sessions use HttpOnly cookies; React stores only public user data.

See [Backend Architecture](backend-architecture.md),
[Frontend Architecture](frontend-architecture.md),
[Authentication Security](../authentication-security.md), and
[API Conventions](../api/api-conventions.md).
