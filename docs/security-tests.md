# Security test register
Actual results are pending unless linked to executed evidence. No screenshot has been fabricated.

| ID | Lecture | Test input / mechanism | Expected | Actual | Status | Evidence | Corrective action |
|---|---|---|---|---|---|---|---|
| TC01 | L03 | Invalid email | Reject registration | Server credential parser rejected invalid email | Component pass | [Node output](evidence/local-unit-tests.txt) | Retest on authenticated route |
| TC02 | L03 | Negative salary | 400 | Employee schema rejected negative salary | Component pass | [Node output](evidence/local-unit-tests.txt) | Retest on authenticated route |
| TC03 | L03 | Empty name | 400 | Employee schema rejected whitespace-only name | Component pass | [Node output](evidence/local-unit-tests.txt) | Retest on authenticated route |
| TC04 | L04 | Oversized name | 400 | Employee schema rejected 101 characters | Component pass | [Node output](evidence/local-unit-tests.txt) | Retest on authenticated route |
| TC05 | L04 | Oversized body | 413 | JSON reader returned status 413 above 16 KiB | Component pass | [Node output](evidence/local-unit-tests.txt) | Retest on authenticated route |
| TC06 | L04 | Extreme salary | 400 | Employee schema rejected salary above 10,000,000 | Component pass | [Node output](evidence/local-unit-tests.txt) | Retest on authenticated route |
| TC07 | L05 | TypeScript and production build | Pass | Type check and production build exited successfully | Pass | [Validation](validation.md) | None |
| TC08 | L05 | Dependency audit | No high vulnerabilities | Initial audit found four affected packages | Pass after retest | [Audit](evidence/local-dependency-audit.txt) | Updated Next.js, PostCSS, Sharp and Zod |
| TC09 | L05 | Browser security scan | No high findings | Not run | Pending | None | Assess after execution |
| TC10 | L06 | Password storage | No plaintext | Not run | Pending | None | Assess after execution |
| TC11 | L06 | Login throttling | Rate limited | Not run | Pending | None | Assess after execution |
| TC12 | L06 | Salary storage | Authenticated ciphertext | AES-GCM round trip succeeded and changed tag failed authentication | Component pass | [Node output](evidence/local-unit-tests.txt) | Retest stored ciphertext on authenticated route |
| TC13 | L07 | Executable upload | Reject | Upload validator rejected an executable file type | Component pass | [Node output](evidence/local-unit-tests.txt) | Retest on authenticated route |
| TC14 | L07 | Oversized file | 413 | Upload validator returned status 413 one byte over 4 MiB | Component pass | [Node output](evidence/local-unit-tests.txt) | Retest on authenticated route |
| TC15 | L07 | Filename with dot-dot | Reject | Upload validator rejected a PDF name containing dot-dot | Component pass | [Node output](evidence/local-unit-tests.txt) | Retest on authenticated route |
| TC16 | L08 | SQL injection login | Reject | Not run | Pending | None | Assess after execution |
| TC17 | L08 | Stored XSS | Rendered as text | Not run | Pending | None | Assess after execution |
| TC18 | L08 | Employee admin mutation | 403 | Not run | Pending | None | Assess after execution |
| TC19 | L09 | EICAR test file | Reject | ClamAV adapter returned clean=false with the local EICAR signature | Adapter pass | [ClamAV output](evidence/local-clamav.txt) | Retest on authenticated route |
| TC20 | L09 | Tampered document | 409 | Not run | Pending | None | Assess after execution |
| TC21 | L09 | Scanner unavailable | 503 | ClamAV adapter returned status 503 after clamd stopped | Adapter pass | [ClamAV output](evidence/local-clamav.txt) | Retest on authenticated route |
## Executed release cases

| Test | Preconditions | Steps | Finding | Retest |
|---|---|---|---|---|
| TC07 | Node 24 local executor and lockfile dependencies | Run `npm run typecheck` and `npm run build` from the repository root | Compilation and type checking succeeded | Build rerun after the confirmation redirect fix |
| TC08 | Installed production dependency tree and npm advisory access | Run `npm audit --omit=dev --audit-level=high` | Baseline flagged one critical and three high-severity packages | Updated dependency tree reported zero vulnerabilities |

Component and adapter passes establish the documented layer only. The authenticated application-route checks for those cases remain open.
