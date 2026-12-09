# Malware scanner

SecureStaff sends raw document bytes to `MALWARE_SCANNER_URL` over HTTPS with
a bearer token. It requires an explicit clean result before storing an upload.
Missing configuration, timeouts and malformed or unavailable scanner responses
fail closed. File signature checks are an additional control.

## ClamAV adapter

Run the included adapter on a machine you already operate. It uses Node.js,
ClamAV's daemon, Poppler’s `pdfdetach` for inspecting PDF attachments, and a Unix socket. It can be used locally without a paid
service. A deployed web application requires a reachable HTTPS reverse proxy
on that machine. The daemon socket and adapter's plain HTTP port should stay
local to the scanner machine.

1. Install a supported ClamAV release and use FreshClam to install and update
   the official signature database.
2. Configure clamd with a Unix socket accessible to the adapter, a
   `StreamMaxLength` of at least 4 MiB, a `MaxScanTime` within the adapter’s
   seven-second ClamAV scan deadline, and `AlertExceedsMax yes`. Start
   clamd after the signature database is available.
3. Set `CLAMD_SOCKET` to the socket path and `MALWARE_SCANNER_TOKEN` to a
   randomly generated secret of at least 32 characters. Optionally set
   `SCANNER_PORT` (default `3311`). Run `node tools/scanner/server.mjs`.
   For environments where Unix sockets are unavailable, configure clamd with
   `TCPAddr 127.0.0.1` and set `CLAMD_LOOPBACK_PORT` to its local port. The
   adapter always uses loopback for TCP. Do not publish the clamd port.
4. For deployment, forward HTTPS POST requests for `/scan` to the adapter
   and set the application’s scanner URL and token as server-only secrets.
   Set the proxy upload limit to 4 MiB and keep its timeout above the adapter
   scan timeout. Maintain the engine and signature updates.

The adapter accepts one raw file of at most 4 MiB per request and runs at most
two scans concurrently. It returns HTTP 200 with a boolean `clean` verdict
for an explicit clamd result and HTTP 503 for scanner errors.

See the [ClamAV service guide](https://docs.clamav.net/manual/Usage/Services.html)
and [signature management guide](https://docs.clamav.net/manual/Usage/SignatureManagement.html).

## Local verification

ClamAV 1.4.6 ran over loopback against the official 68-byte EICAR test file.
The ClamAV CDN returned HTTP 503 in the test environment, so the daemon
loaded a local hash signature for that fixture only. This verifies the
engine-to-adapter path and the fail-closed behavior. Production requires
FreshClam-managed official signatures. See [the execution evidence](evidence/local-clamav.txt).

With a configured daemon and adapter, repeat the integration check with
`node tests/scanner-smoke.mjs http://127.0.0.1:3311 /path/to/eicar.com.txt`.
Set the adapter's test token through the environment.

## Authenticated file lifecycle check

The optional application test runs against a real scanner and a loopback
Supabase substitute. Use a TLS proxy bound to 127.0.0.1, the scanner adapter,
and a local CA trusted through `NODE_EXTRA_CA_CERTS`. Set
`AUTH_SMOKE_SCANNER_URL` to the proxy's HTTPS scan URL and
`AUTH_SMOKE_SCANNER_TOKEN` to its local test token. Run the production build
and then `node tests/authenticated-smoke.mjs`. Test mode accepts only a
loopback HTTPS scanner URL.

For the negative path, configure only the test daemon with a hash signature
for the harmless UTF-8 fixture `%PDF-1.7\nSecureStaff scanner test marker`
(where `\n` is one line feed and no final newline is present).
The fixture must yield a negative verdict before any Storage request.
The earlier raw EICAR adapter test is separate. Use official signatures for
production and remove all local fixture signatures. See
[authenticated lifecycle evidence](evidence/local-scanner-route.txt).

## Official daily signature retest

FreshClam downloaded and verified the official daily database version 28206.
The second download attempt for the main database failed at the CDN header
check. With only the official daily signatures loaded, the real adapter
rejected the raw EICAR file. The first authenticated application run accepted
a PDF containing the test attachment. After adding bounded PDF attachment
inspection on the scanner, that same PDF was rejected before storage and the
clean PDF still completed the file lifecycle. The attachment rejection is an
explicit document policy; the raw test is the ClamAV signature result.

Install Poppler's `pdfdetach` on the scanner host. PDF inspection failure
(including a missing tool or encrypted input that cannot be inspected) returns
a scanner error. Verify that FreshClam successfully installs the full official
database set before enabling production uploads. See the
[official daily adapter output](evidence/official-scanner-adapter.txt) and
[authenticated application retest](evidence/official-scanner-route.txt).

A follow-up recovered the previously downloaded official main database v63
after ClamAV's signature tool reported `Verification OK`. With the verified
main and daily databases loaded together, the PDF with the EICAR attachment
was again denied before Storage and the clean PDF completed the lifecycle.
FreshClam was still on CDN cooldown for the bytecode download.
[Main and daily retest](evidence/official-scanner-main-daily.txt).
