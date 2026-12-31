# MI Footwear — Laravel

Laravel 12 serves the existing React storefront through Inertia and Vite. The
original Next.js application remains in the repository during migration; its
shared UI and existing behavior are not being replaced by a new template.

## Local setup

From this directory:

```powershell
composer install
npm install
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Edit `.env` before starting the application:

- Configure `APP_URL` and a reachable MySQL/MariaDB connection.
- Set `BETTER_AUTH_SCRYPT_NODE_BINARY` to the Node executable available to PHP.
- Configure external service keys only when those integrations are required.
- For Resend, set both `RESEND_API_KEY` and `EMAIL_FROM` to a verified sender; email sending stays disabled without both values.
- Keep `.env` and all secrets out of source control.
- For a new local environment only, generate `APP_KEY` with `php artisan key:generate`
  if it is empty. Do not rotate an existing key without an approved plan.

Build and start:

```powershell
npm run build
php artisan serve
```

For Vite hot reload, run `npm run dev` in a second terminal.

## Existing database safety

Do not run migrations, seeders, or write operations against the existing
database until its connection and schema have been verified and a backup has
been confirmed. The baseline migration is for an empty database and rejects
existing M1 tables; it is not a data-preserving migration for the legacy
database. The storefront home, catalog, and product detail routes require the
catalog database and will not work against a missing or empty database.
Legal and operational policy pages remain unavailable in production until
their business and legal details have been confirmed; do not replace them with
sample contact details or draft terms.

The migration audit, route coverage, verification results, and remaining
blockers are documented in [`../docs/legacy-architecture-audit.md`](../docs/legacy-architecture-audit.md).

## Verification

```powershell
php artisan test
vendor/bin/pint --test
npm run build
```
