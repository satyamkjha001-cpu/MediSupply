# API Conventions

Development base: `http://localhost:4800/api`

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/auth/register` | Register a user |
| POST | `/auth/login` | Authenticate and set cookies |
| POST | `/auth/logout` | Clear session and CSRF cookies |
| GET | `/auth/me` | Return the authenticated public user |

Successful responses use `success`, `message` and `data` where applicable.
Errors use `success: false`, `statusCode`, `errorCode` and `message`.

Browser requests include credentials. Authenticated state-changing requests
send `X-CSRF-Token` from the readable CSRF cookie.

The full endpoint list is in [API documentation](../../API_DOCUMENTATION.md).
