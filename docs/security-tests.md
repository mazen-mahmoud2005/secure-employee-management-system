# Security test register
Actual results are pending unless linked to executed evidence. No screenshot has been fabricated.

| ID | Lecture | Test input / mechanism | Expected | Actual | Status | Evidence | Corrective action |
|---|---|---|---|---|---|---|---|
| TC01 | L03 | Invalid email | Reject registration | Not run | Pending | None | Assess after execution |
| TC02 | L03 | Negative salary | 400 | Not run | Pending | None | Assess after execution |
| TC03 | L03 | Empty name | 400 | Not run | Pending | None | Assess after execution |
| TC04 | L04 | Oversized name | 400 | Not run | Pending | None | Assess after execution |
| TC05 | L04 | Oversized body | 413 | Not run | Pending | None | Assess after execution |
| TC06 | L04 | Extreme salary | 400 | Not run | Pending | None | Assess after execution |
| TC07 | L05 | TypeScript build | Pass | Not run | Pending | None | Assess after execution |
| TC08 | L05 | Dependency audit | No high vulnerabilities | Not run | Pending | None | Assess after execution |
| TC09 | L05 | Browser security scan | No high findings | Not run | Pending | None | Assess after execution |
| TC10 | L06 | Password storage | No plaintext | Not run | Pending | None | Assess after execution |
| TC11 | L06 | Login throttling | Rate limited | Not run | Pending | None | Assess after execution |
| TC12 | L06 | Salary storage | Authenticated ciphertext | Not run | Pending | None | Assess after execution |
| TC13 | L07 | Executable upload | Reject | Not run | Pending | None | Assess after execution |
| TC14 | L07 | Oversized file | 413 | Not run | Pending | None | Assess after execution |
| TC15 | L07 | Traversal filename | Reject | Not run | Pending | None | Assess after execution |
| TC16 | L08 | SQL injection login | Reject | Not run | Pending | None | Assess after execution |
| TC17 | L08 | Stored XSS | Rendered as text | Not run | Pending | None | Assess after execution |
| TC18 | L08 | Employee admin mutation | 403 | Not run | Pending | None | Assess after execution |
| TC19 | L09 | EICAR test file | Reject | Not run | Pending | None | Assess after execution |
| TC20 | L09 | Tampered document | 409 | Not run | Pending | None | Assess after execution |
| TC21 | L09 | Scanner unavailable | 503 | Not run | Pending | None | Assess after execution |