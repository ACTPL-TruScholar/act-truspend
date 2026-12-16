# POST /api/student/grants/{grantId}/eligibility/identity

_Generated from the code by TruCopilot — not verified by the owner._

Route registered at `src/routes/student.js:90`; handler `inline handler (src/routes/student.js)` in `src/routes/student.js` lines 90-94.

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
| 200 | always | — | src/routes/student.js:93 | handler |
| 400 | when the request body is not valid JSON | "Request body is not valid JSON" BAD_REQUEST, body {error{code, message}} | src/routes/middleware.js:93 | error handler errorHandler |
| 413 | when the request body is larger than the body parser's limit | "Request body is too large" PAYLOAD_TOO_LARGE, body {error{code, message}} | src/routes/middleware.js:97 | error handler errorHandler |
| 415 | when the request body's content encoding is not supported | "Send the request body as uncompressed UTF-8 JSON" UNSUPPORTED_MEDIA_TYPE, body {error{code, message}} | src/routes/middleware.js:101 | error handler errorHandler |
| 500 | when any other error — an exception no check above answers | "Something went wrong. Please try again." INTERNAL, body {error{code, message}} | src/routes/middleware.js:105 | error handler errorHandler |

A thrown error (message / code above) is answered as {error{code, message, details (only when the error carries one — absent otherwise)}} — errorHandler (src/routes/middleware.js:84).

## Request fields

| Field | In | Required | Type / values | Read at |
|---|---|---|---|---|
| `grantId` | params | yes (path parameter) | — | src/routes/student.js:93 |
| `challengeId` | body | yes — 400 when `the validator requires it` (validator) | string | src/routes/student.js:92 |
| `aadhaarConsent` | body | yes — 400 when `the validator requires it` (validator) | boolean | src/routes/student.js:92 |
| `proof` | body | yes — 400 when `the validator requires it` (validator) | string | src/routes/student.js:92 |

## Response fields

- 200: body {identity{method: "AADHAAR_OVSE", provider, passed, verifiedAt, resultHash, checks[{id: "uidaiSignature", label: "UIDAI signature", passed, detail} (only when not (check('uidaiSignature', 'UIDAI signature', payload !== null…)), {id: "proofAge", label: "Proof is recent", passed, detail} (only when check('uidaiSignature', 'UIDAI signature', payload !== null…), {id: "nameMatch", label: "Name matches the student record", passed, detail} (only when check('uidaiSignature', 'UIDAI signature', payload !== null…), {id: "dobMatch", label: "Date of birth matches", passed, detail} (only when check('uidaiSignature', 'UIDAI signature', payload !== null…)]}}

## Test cases

| # | Role | Input (synthetic) | Setup (create first) | Expected | Source | After the run |
|---|---|---|---|---|---|---|
| 1 | anonymous (no credential) | `POST /api/student/grants/<grantId>/eligibility/identity; body {challengeId: <id>, aadhaarConsent: <aadhaarConsent>, proof: 'Test proof'}; no credential` | an Authorization value the guard rejects so that '!user' holds (malformed, expired, signed by another key or missing the claim it reads) | 401 — when !user — "Authentication required" UNAUTHORISED | src/lib/errors.js:16 (guard requireRole('student'), registered src/app.js:44) | passed: 401 passed — test test_guard_401_unauthorised_user (kept: passed against the live app, value assertion executed; run once after the writer stopped (no model call)) |
| 2 | authenticated, without role student | `POST /api/student/grants/<grantId>/eligibility/identity; body {challengeId: <id>, aadhaarConsent: <aadhaarConsent>, proof: 'Test proof'}` | none | 403 — when !roles.includes(user.role) — "You are not authorised to perform this action" FORBIDDEN | src/lib/errors.js:17 (guard requireRole('student'), registered src/app.js:44) | not run — case executor: input not derivable: aadhaarConsent |
| 3 | an authenticated caller whose account record is deleted (AT5_AUTH_HEADERS_STATE_DELETED) | `POST /api/student/grants/<grantId>/eligibility/identity; body {challengeId: <id>, aadhaarConsent: <aadhaarConsent>, proof: 'Test proof'}` | the caller's own account record = deleted — credential AT5_AUTH_HEADERS_STATE_DELETED (until such an identity exists the case is not testable as that state) | 403 — when !record — "You are not authorised to perform this action" FORBIDDEN | src/lib/errors.js:17 | not run — case executor: input not derivable: aadhaarConsent |
| 4 | STUDENT (role student (requireRole('student'))) | `POST /api/student/grants/<grantId>/eligibility/identity; body {challengeId: <id>, aadhaarConsent: <aadhaarConsent>, proof: 'Test proof'}` | preconditions (every error above false): the caller's account record ≠ deleted; a Grant exists and matches (grant.studentId === actor.studentId) — made by the run first (through the app's own operations when one creates it, else in the run's own database); Grant.status = PENDING_ELIGIBILITY; a Challenge exists and matches (challenge.grantId === grant.id and challenge.studentId === grant.studentId) (made the same way); a Student exists (made the same way); the request is sent as JSON (Content-Type: application/json; an empty object {} when it carries no field) | 200 — body {identity{method: "AADHAAR_OVSE", provider, passed, verifiedAt, resultHash, checks[{id: "uidaiSignature", label: "UIDAI signature", passed, detail} (only when not (check('uidaiSignature', 'UIDAI signature', payload !== null…)), {id: "proofAge", label: "Proof is recent", passed, detail} (only when check('uidaiSignature', 'UIDAI signature', payload !== null…), {id: "nameMatch", label: "Name matches the student record", passed, detail} (only when check('uidaiSignature', 'UIDAI signature', payload !== null…), {id: "dobMatch", label: "Date of birth matches", passed, detail} (only when check('uidaiSignature', 'UIDAI signature', payload !== null…)]}} | src/routes/student.js:93 | passed (status only): 200 passed — behaviour test test_student_eligibility_verify (story student/student-eligibility-verify, kept) asserts 200 on POST /api/student/grants/{grantId}/eligibility/identity — status only: the test asserts none of AADHAAR_OVSE, Date of birth matches, Name matches the student record |
