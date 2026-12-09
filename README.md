# SecureStaff

Development scaffold for Secure Employee Management System. Not production-ready.

## Run locally
Use Node.js 22, copy `.env.example` to `.env.local`, configure the Supabase URL and publishable key, then run `npm install` and `npm run dev`. Never commit secrets. Dependency versions and build must be verified before deployment.

## Status
Initial landing page, authentication actions and RLS-backed read-only dashboard. CRUD, secure uploads, encryption, audit logging, session refresh, security tests and deployment remain pending. No real employee data should be used.

## Local development

Use Node.js 22 (latest 22.x). Copy `.env.example` to `.env.local`,
configure the Supabase URL and publishable key, set `APP_ORIGIN` to the canonical public URL for deployment, and set the server-only
secret key and a randomly generated 32-byte hex salary encryption key.
Keep the encryption key backed up in a secure secret manager.

```sh
npm ci
npm run typecheck
npm test
npm audit --omit=dev
npm run build
npm run dev
```

The migration directory contains the recovered original schema and the
follow-up migration that restricts direct record writes and adds a server-only
role-change function. Apply migrations in order to a controlled environment
before testing authenticated writes. Never replay an already applied migration.

### Supabase email templates

The application uses Supabase server-side email verification. Set the Site URL
to the canonical application URL and configure the **Confirm signup** and
**Reset password** templates to use these respective destinations.

```text
{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email
{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery
```

Keep email confirmation enabled. Configure a 12-character minimum password in
Supabase Auth so direct Auth requests enforce the same minimum. For the first
administrator, verify a designated account, confirm its UUID, then have the
database operator promote that exact profile through a controlled SQL session.
Subsequent role changes use the Users and roles page.

See [scanner requirements](docs/scanner.md), the [security test register](docs/security-tests.md),
and the [release validation status](docs/validation.md).

The [architecture and operating guide](docs/architecture.md) covers the system
design, data flow, API, control mapping, and administrator tasks.

Set `AUTH_RATE_LIMIT_KEY` to a separate random 32-byte hexadecimal value to enable sign-in. The application admits eight attempts per normalized email in each five-minute window. Supabase Auth provider limits apply separately to its public Auth endpoints.

Confirmation and recovery links open a Continue page. Email previews can open the link without consuming the token. Only the same-origin form submission verifies it.

## Public design demonstration

Set `SECURESTAFF_DEMO=1` on the Vercel review project. Leave Supabase and
scanner credentials unset there. The landing page links to the interactive
fictional Admin and Employee workspaces. The demo blocks live Auth, dashboard,
and API routes. The demo accepts no passwords or files, and its in-memory
changes reset when the page reloads. Production employee records, email
delivery, private Storage and malware scanning remain independent release checks.

## Authenticated deployment

An authenticated deployment uses the same Supabase project with
`SECURESTAFF_DEMO=0`, an HTTPS `APP_ORIGIN`, the publishable key and the
server-only `SUPABASE_SECRET_KEY`, `SALARY_ENCRYPTION_KEY` and
`AUTH_RATE_LIMIT_KEY`. Save the three server-only credentials as sensitive
production environment variables. Keep the salary key stable once records
exist. Configure the canonical Vercel origin in Supabase Auth and use both
token-hash email templates above before testing the email links.

If the private malware scanner is unconfigured, the document page omits its
upload form and the API rejects uploads. Existing clean document reads and
ownership checks remain available. Uploads require a configured HTTPS scanner
and a successful scan verdict for each file.
