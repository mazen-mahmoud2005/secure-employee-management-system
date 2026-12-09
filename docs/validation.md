# Release validation

Base repository commit `2e8f32e8d21c2cd3149c769f5f99aeeefef45486` had a
successful [GitHub Actions run](https://github.com/mazen-mahmoud2005/secure-employee-management-system/actions/runs/48310228122).
That run only checked the historical build and types.

The initial production dependency audit reported four affected packages
(Next.js, PostCSS, Sharp, and Zod). The updated pinned dependency set reported
`found 0 vulnerabilities` on a subsequent production audit. Reproduce using
`npm ci --ignore-scripts` and `npm audit --omit=dev`.

`npm test` exercises bounded request decoding and salary encryption using
Node's test runner. The ten local tests cover valid JSON, malformed JSON,
invalid UTF-8, unsupported content types, declared and actual byte limits,
the exact limit, malformed Content-Length, fresh IVs and tag format, and
missing-key rejection. These unit results do not count as completed
end-to-end release cases.

The existing hosted database was inspected through the Supabase connector.
The five public application tables had RLS enabled, the document bucket was
private, and the security advisor reported no findings at the time of the
baseline inspection. The application review nonetheless identified authenticated
write grants that allowed admins to bypass server validation. The follow-up
migration revokes those grants and directs writes through validated server routes.

The follow-up migration executed in a rollback-only transaction on the existing
database. SQL assertions confirmed that authenticated clients could neither
write employee or department rows nor invoke the role function, and that the
service role could invoke it. Those changes were rolled back.

The production build and 20 local HTTP smoke checks passed. The smoke run used
a loopback Supabase placeholder and covered public URLs, anonymous API rejection,
protected redirects, API cache headers, and a browser security header.
See [HTTP evidence](evidence/local-http-smoke.txt), [unit evidence](evidence/local-unit-tests.txt),
and [audit evidence](evidence/local-dependency-audit.txt).

## Open release checks

- Verify hosted Auth and
  authenticated role changes and employee association end to end.
- Configure and verify email delivery and recovery, including application templates.
- Provision a trusted malware scanner and confirm both clean-file acceptance
  and rejection of the EICAR test file. Uploads fail closed pending configuration.
- Complete the release security register and authenticated browser workflows
  using fictional accounts, then capture genuine evidence.
- Verify the actual Vercel team plan before creating or deploying the project.

## Browser evidence

Playwright with bundled headless Chromium verified login layout without
horizontal overflow at 1440 × 900 and 390 × 844, initial keyboard focus,
and navigation to password recovery and registration. These public-page
checks use no credentials. See [execution output](evidence/local-browser.txt),
the [desktop capture](evidence/login-desktop.png), and the
[mobile capture](evidence/login-mobile.png).

The follow-up migration was retested in a rollback-only transaction after adding
the upload quota. The [SQL assertions](../tests/database-assertions.sql) verified
the restricted function grants, five available slots for a fictional account,
rejection of its sixth attempt, and quota reset after advancing the stored
window. End-to-end HTTP throttling still needs an authenticated test session.

## Hosted hardening and dashboard verification

Supabase recorded migration `20261209134602_server_managed_records`. The migration
restricts direct record writes, adds the upload quota and role functions, and gives
authenticated roles a department aggregate that runs under their existing RLS.
The pre- and post-apply queries both observed four departments and no employee or
profile records. In a separate rollback-only transaction, a fictional employee
could count one record while a fictional admin could count both fixture records.
Anonymous users had no execute grant. The security advisor reported one
informational finding for the private upload quota table, where access is
intentionally limited to the server-side function and no RLS policy grants access.

The Next.js production build rendered department data for an administrator and
omitted the chart for an employee in [HTTP fixture tests](evidence/local-authenticated-smoke.txt).
Desktop, tablet and mobile screenshots were captured using the same fictional
fixture. Each viewport passed the chart assertion, width check and initial
keyboard navigation check.

- [Desktop](evidence/dashboard-desktop.png)
- [Tablet](evidence/dashboard-tablet.png)
- [Mobile](evidence/dashboard-mobile.png)

## Sign-in throttling

Migration `20261209135154_signin_rate_limit` was applied to hosted Supabase.
A rollback-only SQL test verified eight admissions, ninth-attempt denial, a
separate account counter, window reset, and restricted function execution.
The [local HTTP test](evidence/local-signin-smoke.txt) exercised the production
Next.js sign-in form and confirmed that email case variants share one cap and
the ninth request never reaches the simulated Auth endpoint.

## Email verification and recovery

Hosted Auth settings returned email enabled, registration enabled, and automatic
email confirmation disabled. No test email was sent to a real address.

The production Next.js build was tested against a fictional loopback Auth
provider. The checks verified rejection of an invalid signup, identical recovery
messages, same-origin token submission, no token consumption on link preview,
and handling of expired recovery links. Chromium submitted an email confirmation
and reached the authenticated dashboard. See [email flow evidence](evidence/local-email-flow.txt).
Hosted email templates and actual delivery still require a controlled inbox.
