# SecureStaff architecture and operating guide

SecureStaff is an academic employee-management application. It gives
administrators access to employee records, departments, roles and security events.
Employees can see their own linked record and manage their profile and documents.
The project aims to keep personal information private and provide traceable
security decisions using services suitable for a small deployment.

## Components and data flow

```mermaid
flowchart LR
    Browser[Employee or administrator] --> App[Next.js application]
    App --> Auth[Supabase Auth]
    App --> Data[PostgreSQL and RLS]
    App --> Scanner[Trusted malware scanner]
    App --> Storage[Private object storage]
```

Supabase Auth handles credentials, verification email, and sessions. Next.js
validates the authenticated identity, reads the current application role, and
uses user-scoped queries for data governed by RLS. Validated server-side writes
use a privileged client only where direct client access would bypass application
controls. Salary encryption happens before the database write. A document is
checked for size, name, content type, and signature before the scanner receives
the file bytes. A clean verdict is required for storage. The download handler
checks authorization and compares the computed SHA-256 digest with the stored
value before returning the attachment.

## Entity relationships

```mermaid
erDiagram
    AUTH_USER ||--o| PROFILE : has
    AUTH_USER o|--o| EMPLOYEE : linked_to
    DEPARTMENT o|--o{ EMPLOYEE : contains
    AUTH_USER ||--o{ DOCUMENT : owns
    AUTH_USER o|--o{ SECURITY_LOG : acts_in
```

Profile roles are limited to `admin` and `employee`. Employee account links
are optional and unique. Document object keys are unique and independent of
user-supplied names. Log actor references can be null for events without a user.

## Use cases

| Actor | Use cases |
|---|---|
| Visitor | Open the landing page, register, verify email, sign in, start recovery |
| Employee | View linked record, edit display name, update password, manage owned documents |
| Administrator | Maintain employee and department records, associate accounts, change other profiles’ roles, review documents and security events |

## API reference

| Route | Methods | Contract |
|---|---|---|
| `/api/employees` | GET, POST, PATCH, DELETE | List RLS-visible employees. Admin writes accept names, position, department and optional linked user. Creation requires salary. PATCH accepts a record ID and may preserve the existing salary. |
| `/api/departments` | GET, POST, PATCH, DELETE | List departments. Admin writes accept a name for creation, ID and name for editing, or ID for deletion. |
| `/api/profile` | GET, PATCH | Read the signed-in profile and update its display name. |
| `/api/users` | GET, PATCH | Admin-only profile listing and role changes. PATCH accepts user ID and role. |
| `/api/documents` | GET, POST, DELETE | List visible document metadata, download by ID, upload the multipart `file` field, or delete by ID. |
| `/api/security-logs` | GET | List recent application security events for admins. |

Common responses include 400 for invalid data, 401 for an absent session, 403
for denied permissions, 404 for an unavailable record, 413 for oversized input,
415 for unsupported media, 429 for throttled uploads, and 503 for unavailable
dependencies. File upload uses a fixed per-account limit of five attempts per
minute once the hardening migration is applied.

## Threat model and lecture mapping

| Lecture | Risk | Implemented controls and verification scope |
|---|---|---|
| 3 | Invalid or unexpected input | Zod schemas, strict mutation fields, bounded names and numeric ranges. Request decoding has unit coverage. |
| 4 | Oversized requests and resource exhaustion | Stream-length caps and upload size limits. Managed JavaScript provides memory-safe primitives for normal code, while large allocations, unbounded inputs and native dependencies still require limits and patching. |
| 5 | Vulnerabilities introduced by changes or dependencies | Lockfile, type checks, unit tests, production build, audit and CI. See the security register for actual execution status. |
| 6 | Account compromise or salary disclosure | Supabase Auth, server-side identity checks and AES-256-GCM salary encryption with a random IV. Auth settings and key management require operator verification. |
| 7 | File disclosure, tampering, unsafe paths | Private bucket, MIME and signature checks, random object keys, authorization, digest verification, and guarded deletion. |
| 8 | Cross-origin mutations and unauthorized access | Origin checks, RLS, restricted writes, validated filters, safe error messages and browser security headers. |
| 9 | Malware and repeated upload attempts | Scanner integration fails closed, time and body bounds, database-backed upload throttling, and scan outcome logs. Real scanner provisioning and EICAR results remain pending. |

## Administrator workflow

1. Verify the designated first admin account and initialize its role as described
   in the README.
2. Add departments and create employee records from the dashboard. The Users and
   roles page shows account IDs for linking an existing account.
3. Assign roles from Users and roles. The authenticated admin can change another
   profile; the SQL transaction checks the acting role again.
4. Review security events and inspect the scanner service before enabling document
   uploads. Keep the Supabase secret, encryption key and scanner token in the
   deployment platform’s secret environment settings.
5. Verify the release gates in the security register before promoting the build.

## Deployment and known limits

Use the existing Supabase project, verify the hosting plans, configure the email
site URL and templates, apply verified migrations in order, and configure
scanner secrets. Deploy only after the required security and functional tests
pass, then run a lightweight smoke test. The employee workspace uses server-side name search, department filtering,
name sorting, and ten-record pages. Scanner provisioning, authenticated
integration evidence, and production sign-off remain open.

The administrator dashboard reads department counts through
`securestaff_department_totals`. The function runs under the caller’s database
permissions and RLS. The chart reports counts rather than employee identifiers.

## Academic demonstration

Use a controlled environment and fictional profiles. Start at the landing page,
show the email confirmation flow, then sign in separately with the administrator
and employee accounts. Compare the available navigation and records, create a
department and an employee, and show the resulting events as administrator.
Use the department chart to explain why aggregation still honors RLS.

For the file segment, use a clean fixture and the controlled malware test
environment. When a working scanner is available, demonstrate the clean
upload, controlled rejection, and digest check. If the scanner is offline,
demonstrate its explicit refusal and the resulting audit record. Present the
[security test register](security-tests.md) alongside the test outputs and
clearly identify which execution layers supplied the evidence.

Keep production credentials, real staff records, and real employee files
outside the demonstration. Complete the hosted checks in the validation guide
before presenting a public production URL.
