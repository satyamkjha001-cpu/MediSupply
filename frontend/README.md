# MediSupply Frontend

Next.js 16 App Router frontend.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Browser API requests use `/api` and Next.js proxies
them to `BACKEND_API_ORIGIN`, which defaults to `http://localhost:4800`.

## Authentication

- Session restoration uses `/api/auth/me`.
- Requests include browser credentials.
- JWTs remain in HttpOnly cookies and are never stored by browser JavaScript.
- Authenticated mutations send the readable CSRF cookie value in `X-CSRF-Token`.

## Validation

```bash
npx tsc --noEmit
npm run lint
npm run build
```
