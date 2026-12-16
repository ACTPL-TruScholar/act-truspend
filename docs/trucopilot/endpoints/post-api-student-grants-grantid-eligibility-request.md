# POST /api/student/grants/{grantId}/eligibility/request

_Generated from the code by TruCopilot — not verified by the owner._

Route registered at `src/routes/student.js:84`; handler `inline handler (src/routes/student.js)` in `src/routes/student.js` lines 84-87.

## Who may call it

- role student only (requireRole('student')). conditions: via student → currentUser → unauthorised: 401 when !user; via student → forbidden: 403 when !record
- test identity: STUDENT — role student (requireRole('student')) (credentials in `AT5_AUTH_HEADERS_STUDENT`) — provisioned in this run (a seeded synthetic user and the app's own session token, signed with the run's generated secret)

## Guards, in the order they run

| # | Guard | Kind | Registered | Defined | Answers |
|---|---|---|---|---|---|
| 1 | `requireRole('student')` | authenticates | src/app.js:44 | src/routes/middleware.js:27-34 | 401 when `!user` (src/routes/middleware.js:30 (via the helper at src/lib/errors.js:16)) |
| 2 | `requireRole('student')` | role student | src/app.js:44 | src/routes/middleware.js:27-34 | 403 when `!roles.includes(user.role)` (src/routes/middleware.js:31 (via the helper at src/lib/errors.js:17)) |
| 3 | `via student → currentUser → unauthorised` | condition | the handler | src/lib/errors.js:16 | 401 when `!user` (src/routes/middleware.js:30 (via the helper at src/lib/errors.js:16)) |
| 4 | `via student → forbidden` | condition | the handler | src/lib/errors.js:17 | 403 when `!record` (src/routes/student.js:47 (via the helper at src/lib/errors.js:17)) |

## Responses

| Status | When | Message / code | Where | From |
|---|---|---|---|---|
| 200 | always | — | src/routes/student.js:86 | handler |
| 400 | when the request body is not valid JSON | "Request body is not valid JSON" BAD_REQUEST, body {error{code, message}} | src/routes/middleware.js:93 | error handler errorHandler |
| 413 | when the request body is larger than the body parser's limit | "Request body is too large" PAYLOAD_TOO_LARGE, body {error{code, message}} | src/routes/middleware.js:97 | error handler errorHandler |
| 415 | when the request body's content encoding is not supported | "Send the request body as uncompressed UTF-8 JSON" UNSUPPORTED_MEDIA_TYPE, body {error{code, message}} | src/routes/middleware.js:101 | error handler errorHandler |
| 500 | when any other error — an exception no check above answers | "Something went wrong. Please try again." INTERNAL, body {error{code, message}} | src/routes/middleware.js:105 | error handler errorHandler |

A thrown error (message / code above) is answered as {error{code, message, details (only when the error carries one — absent otherwise)}} — errorHandler (src/routes/middleware.js:84).

## Request fields

| Field | In | Required | Type / values | Read at |
|---|---|---|---|---|
| `grantId` | params | yes (path parameter) | — | src/routes/student.js:86 |

## Response fields

- 200: body {challengeId, nonce, audience, expiresAt, credentialType, trustedIssuers[{did, name}], claims[{name, required: true or false, purpose: "Confirms you are currently enrolled" or "Confirms the institution has marked you eligible for this grant" or "Lets the institution report grant use by programme" or "", expected (only when required is true)}], terms{version: "TRUSPEND-CONSENT-2026.2", title, sections[{heading: "Who is asking", body}, {heading: "Purpose", body}, {heading: "What is shared", body: "Only the credential attributes you choose to disclose: your enrolment status and grant eligibility are required; your programme is optional. For each payment made with this grant: the merchant, amount, purpose category, time and the decision taken."}, {heading: "What is not collected", body: "Your other bank or UPI transactions, academic records beyond the attributes you disclose, and any behavioural profile. Payments outside this grant are never visible to the institution."}, {heading: "Shared ledger", body: "Grant, consent and payment decisions are recorded on the DRUNIX shared ledger as pseudonymous references and cryptographic hashes. Your name, student ID and credential are never written to the ledger."}, {heading: "Automated checks", body: "Each payment is checked against the grant rules and AI-Powered Risk Intelligence signals. Payments that are flagged or need approval are reviewed by an authorised person at the institution, and you can see the reason for every decision."}, {heading: "Retention", body: "Grant records are kept for the life of the grant and the institution's audit retention period, then deleted or anonymised. Ledger entries contain no personal data."}, {heading: "Your rights", body: "You can see your grant data at any time, ask for corrections, and withdraw consent. Withdrawing closes the grant for further payments; completed payments stay on the audit record. Grievances go to the institution's grievance officer."}], hash}, identity{required: true, method: "AADHAAR_OVSE", provider: "SIMULATED", simulated, maxProofAgeHours: 72}}

## Test cases

| # | Role | Input (synthetic) | Setup (create first) | Expected | Source | After the run |
|---|---|---|---|---|---|---|
| 1 | anonymous (no credential) | `POST /api/student/grants/<grantId>/eligibility/request; no credential` | an Authorization value the guard rejects so that '!user' holds (malformed, expired, signed by another key or missing the claim it reads) | 401 — when !user — "Authentication required" UNAUTHORISED | src/lib/errors.js:16 (guard requireRole('student'), registered src/app.js:44) | passed: the case executor sent it as anonymous (no credential): 401 — as expected (status 401, code UNAUTHORISED, message) |
| 2 | authenticated, without role student | `POST /api/student/grants/<grantId>/eligibility/request` | none | 403 — when !roles.includes(user.role) — "You are not authorised to perform this action" FORBIDDEN | src/lib/errors.js:17 (guard requireRole('student'), registered src/app.js:44) | passed: the case executor sent it as role institution_admin (requireRole('institution_admin')): 403 — as expected (status 403, code FORBIDDEN, message) |
| 3 | an authenticated caller whose account record is deleted (AT5_AUTH_HEADERS_STATE_DELETED) | `POST /api/student/grants/<grantId>/eligibility/request` | the caller's own account record = deleted — credential AT5_AUTH_HEADERS_STATE_DELETED (until such an identity exists the case is not testable as that state) | 403 — when !record — "You are not authorised to perform this action" FORBIDDEN | src/lib/errors.js:17 | passed: the case executor sent it as a caller whose account record deleted: 403 — as expected (status 403, code FORBIDDEN, message) |
| 4 | STUDENT (role student (requireRole('student'))) | `POST /api/student/grants/<grantId>/eligibility/request` | preconditions (every error above false): the caller's account record ≠ deleted; a Grant exists and matches (grant.studentId === actor.studentId) — made by the run first (through the app's own operations when one creates it, else in the run's own database); Grant.status = PENDING_ELIGIBILITY; a Institution exists (made the same way); the request is sent as JSON (Content-Type: application/json; an empty object {} when it carries no field) | 200 — body {challengeId, nonce, audience, expiresAt, credentialType, trustedIssuers[{did, name}], claims[{name, required: true or false, purpose: "Confirms you are currently enrolled" or "Confirms the institution has marked you eligible for this grant" or "Lets the institution report grant use by programme" or "", expected (only when required is true)}], terms{version: "TRUSPEND-CONSENT-2026.2", title, sections[{heading: "Who is asking", body}, {heading: "Purpose", body}, {heading: "What is shared", body: "Only the credential attributes you choose to disclose: your enrolment status and grant eligibility are required; your programme is optional. For each payment made with this grant: the merchant, amount, purpose category, time and the decision taken."}, {heading: "What is not collected", body: "Your other bank or UPI transactions, academic records beyond the attributes you disclose, and any behavioural profile. Payments outside this grant are never visible to the institution."}, {heading: "Shared ledger", body: "Grant, consent and payment decisions are recorded on the DRUNIX shared ledger as pseudonymous references and cryptographic hashes. Your name, student ID and credential are never written to the ledger."}, {heading: "Automated checks", body: "Each payment is checked against the grant rules and AI-Powered Risk Intelligence signals. Payments that are flagged or need approval are reviewed by an authorised person at the institution, and you can see the reason for every decision."}, {heading: "Retention", body: "Grant records are kept for the life of the grant and the institution's audit retention period, then deleted or anonymised. Ledger entries contain no personal data."}, {heading: "Your rights", body: "You can see your grant data at any time, ask for corrections, and withdraw consent. Withdrawing closes the grant for further payments; completed payments stay on the audit record. Grievances go to the institution's grievance officer."}], hash}, identity{required: true, method: "AADHAAR_OVSE", provider: "SIMULATED", simulated, maxProofAgeHours: 72}} | src/routes/student.js:86 | passed: the case executor sent it as the run's default session: 200 — as expected (status 200, 8 field(s), 5 value(s), list(s) with items: trustedIssuers (1), claims (3)) |
