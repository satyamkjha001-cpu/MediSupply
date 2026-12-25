# MediSupply — Database Setup and Migrations

**Last checked:** 2026-12-25

Migrations are plain SQL files applied by hand. There is no migration runner and
no table that records which migrations have been applied.

## 1. Set up a new database

[schema.sql](schema.sql) is a full structure export with no data. It already
includes every migration below, so do not run them again after loading it.

```bash
createdb medisupply
psql -v ON_ERROR_STOP=1 -d medisupply -f docs/database/schema.sql
```

If PostgreSQL runs in Docker, prefix the commands with
`docker exec -i <container>` and feed the file through standard input. Then set
`DATABASE_URL` in `server/.env`.

Public registration always creates a `buyer`. The first administrator must be
promoted by a trusted database operator:

```sql
UPDATE users SET platform_role = 'admin' WHERE email = '<admin email>';
```

## 2. Migrations

The files are in `server/db/migrations/`. All are additive and safe to re-run.
The local development database contains all six.

| File | Change |
|---|---|
| `20261207_add_platform_role.sql` | Adds `users.platform_role` with its check |
| `20261209_add_rfq_notifications.sql` | Adds `notifications` and two indexes |
| `20261209_add_quotation_decisions.sql` | Adds `quotation_decisions`, two indexes and the one-active-award-per-RFQ index |
| `20261225_add_account_tokens.sql` | Adds `user_tokens` and `users.password_changed_at` |
| `20261225_add_rate_limits.sql` | Adds `rate_limits` |
| `20261225_add_purchase_orders.sql` | Adds `purchase_orders` and `purchase_order_items`. RFQs awarded earlier do not get an order |

The original 19 tables were created before migrations existed, so no migration
file creates them. `schema.sql` is the only repository source for them. Staging
or production databases, if any exist, have not been compared with it.

## 3. Changing the schema

1. Write a new file named `YYYYMMDD_description.sql`. Never edit an applied one.
2. Wrap it in `BEGIN` / `COMMIT` and use `IF NOT EXISTS` where possible.
3. Test it on a disposable database first.
4. Back up important data before dropping, retyping or rewriting anything.
5. Get explicit approval before a destructive change to shared data.
6. Apply it, run `cd server && npm test`, then update `schema.sql` and
   [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) from the live database.

Refresh `schema.sql` with:

```bash
pg_dump --schema-only --no-owner --no-privileges medisupply > docs/database/schema.sql
```

Remove the `\restrict` and `\unrestrict` lines if another tool must read the file.
