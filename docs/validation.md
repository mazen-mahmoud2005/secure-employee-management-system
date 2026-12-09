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

- Apply the follow-up migration with the application release, then verify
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
