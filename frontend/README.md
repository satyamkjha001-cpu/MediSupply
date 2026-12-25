# MediSupply website

Next.js 16 App Router, React 19, TypeScript and Tailwind CSS 4. To set it up, see
the [main README](../README.md). The API must be running too.

```bash
npm run dev
```

```bash
npx tsc --noEmit && npm run lint && npm run build
```

## Where things are

```text
src/app/          Pages. The folder path is the web address
  (auth)/         Sign-in, registration, email verification, password reset
  (dashboard)/    The signed-in workspace, under /dashboard
  admin/          Administration, under /admin
src/features/     Code for one business area: API calls, components, hooks
src/components/   Shared building blocks: buttons, forms, tables, page layout
src/contexts/     The signed-in user
src/lib/api/      API client and the list of endpoints
src/config/       Menu items and who sees them
src/types/        Shared TypeScript types
```

Folders in brackets, such as `(auth)`, group pages without changing the address.

## How data is loaded

1. A page calls a function in `src/features/<area>/services/`.
2. That function uses `apiClient` with an address from `src/lib/api/endpoints.ts`.
3. The request goes to `/api`, and Next.js forwards it to `BACKEND_API_ORIGIN`.

Signed-in data must be loaded in the browser (`"use client"`), because the session
cookie is not available to Next.js server components.

## Rules to keep

- Use `apiClient`, not `fetch`. It sends the cookies and the CSRF header.
- Use `Alert` for messages, and `ConfirmationDialog` before anything that cannot be
  undone. Do not use `window.confirm`.
- Never store the access token. It stays in an HttpOnly cookie.
- Hiding a button or page is only a convenience. The API must enforce the rule.
- This Next.js version differs from older ones. Check
  `node_modules/next/dist/docs/` before using one of its features.

## Adding a page

1. Create `src/app/(dashboard)/dashboard/<name>/page.tsx`.
2. Put its API calls in `src/features/<name>/services/` and add the addresses to
   `endpoints.ts`.
3. Add it to `src/config/navigation.ts` with the roles that should see it.
