# Security test register
Actual results are pending unless linked to executed evidence. No screenshot has been fabricated.

| ID | Lecture | Test input / mechanism | Expected | Actual | Status | Evidence | Corrective action |
|---|---|---|---|---|---|---|---|
| TC01 | L03 | Invalid email | Reject registration | Invalid signup stopped before Auth and valid fixture reached verification | HTTP fixture pass | [Email flow evidence](evidence/local-email-flow.txt) | Retest on hosted Auth |
| TC02 | L03 | Negative salary | 400 | Employee schema rejected negative salary | HTTP fixture pass | [HTTP evidence](evidence/local-authenticated-smoke.txt) | Retest against hosted Supabase |
| TC03 | L03 | Empty name | 400 | Employee schema rejected whitespace-only name | HTTP fixture pass | [HTTP evidence](evidence/local-authenticated-smoke.txt) | Retest against hosted Supabase |
| TC04 | L04 | Oversized name | 400 | Employee schema rejected 101 characters | HTTP fixture pass | [HTTP evidence](evidence/local-authenticated-smoke.txt) | Retest against hosted Supabase |
| TC05 | L04 | Oversized body | 413 | JSON reader returned status 413 above 16 KiB | HTTP fixture pass | [HTTP evidence](evidence/local-authenticated-smoke.txt) | Retest against hosted Supabase |
| TC06 | L04 | Extreme salary | 400 | Employee schema rejected salary above 10,000,000 | HTTP fixture pass | [HTTP evidence](evidence/local-authenticated-smoke.txt) | Retest against hosted Supabase |
| TC07 | L05 | TypeScript and production build | Pass | Type check and production build exited successfully | Pass | [Validation](validation.md) | None |
| TC08 | L05 | Dependency audit | No high vulnerabilities | Initial audit found four affected packages | Pass after retest | [Audit](evidence/local-dependency-audit.txt) | Updated Next.js, PostCSS, Sharp and Zod |
| TC09 | L05 | Browser security scan | No high findings | Not run | Pending | None | Assess after execution |
| TC10 | L06 | Password storage | No plaintext | Not run | Pending | None | Assess after execution |
| TC11 | L06 | Login throttling | Rate limited | Ninth attempt denied in hosted SQL and local HTTP fixture | SQL and HTTP fixture pass | [HTTP evidence](evidence/local-signin-smoke.txt) | Verify on deployed application |
| TC12 | L06 | Salary storage | Authenticated ciphertext | Employee write sent AES-GCM ciphertext and omitted plaintext | HTTP fixture pass | [HTTP evidence](evidence/local-authenticated-smoke.txt) | Retest against hosted Supabase |
| TC13 | L07 | Executable upload | Reject | Upload validator rejected an executable file type | HTTP fixture pass | [HTTP evidence](evidence/local-authenticated-smoke.txt) | Retest against hosted Supabase |
| TC14 | L07 | Oversized file | 413 | Upload validator returned status 413 one byte over 4 MiB | HTTP fixture pass | [HTTP evidence](evidence/local-authenticated-smoke.txt) | Retest against hosted Supabase |
| TC15 | L07 | Filename with dot-dot | Reject | Upload validator rejected a PDF name containing dot-dot | HTTP fixture pass | [HTTP evidence](evidence/local-authenticated-smoke.txt) | Retest against hosted Supabase |
| TC16 | L08 | SQL injection login | Reject | Not run | Pending | None | Assess after execution |
| TC17 | L08 | Stored text rendering | Rendered as text | A fictional stored department label containing angle brackets was escaped in the dashboard HTML | Scoped rendering pass | [HTTP evidence](evidence/local-records-smoke.txt) | Broader rendering review remains open |
| TC18 | L08 | Employee admin mutation | 403 | Employee write returned 403 and no database request | HTTP fixture pass | [HTTP evidence](evidence/local-authenticated-smoke.txt) | Retest against hosted Supabase |
| TC19 | L09 | EICAR test file and PDF attachment | Reject | Official daily signatures detected the raw fixture. The authenticated application accepted the PDF before remediation and rejected it before storage after retest | Local adapter and HTTP fixture pass | [Adapter](evidence/official-scanner-adapter.txt), [App retest](evidence/official-scanner-route.txt) | Added bounded PDF attachment inspection. Retest deployed scanner with full official signatures |
| TC20 | L09 | Tampered document | 409 | Original fixture downloaded and modified fixture returned 409 with audit denial | HTTP fixture pass | [HTTP evidence](evidence/local-authenticated-smoke.txt) | Retest against hosted Supabase |
| TC21 | L09 | Scanner unavailable | 503 | App returned 503 and recorded a scanner error with no storage access | HTTP fixture pass | [HTTP evidence](evidence/local-authenticated-smoke.txt) | Retest against hosted Supabase |
## Executed release cases

| Test | Preconditions | Steps | Finding | Retest |
|---|---|---|---|---|
| TC07 | Node 24 local executor and lockfile dependencies | Run `npm run typecheck` and `npm run build` from the repository root | Compilation and type checking succeeded | Build rerun after the confirmation redirect fix |
| TC08 | Installed production dependency tree and npm advisory access | Run `npm audit --omit=dev --audit-level=high` | Baseline flagged one critical and three high-severity packages | Updated dependency tree reported zero vulnerabilities |

Component and adapter passes establish the documented layer only. The authenticated application-route checks for those cases remain open.

The HTTP fixture exercised the production Next.js build with a loopback Supabase substitute and fictional users. The checks establish route behavior, including a retest after the same-origin fix. Hosted Supabase sessions, database persistence and production scanner connectivity require separate verification.
