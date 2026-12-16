# POST /api/student/aadhaar/sample-proof

_Generated from the code by TruCopilot — not verified by the owner._

Route registered at `src/routes/student.js:98`; handler `inline handler (src/routes/student.js)` in `src/routes/student.js` lines 98-103.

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
| 403 | when `!roles.includes(user.role)` | "You are not authorised to perform this action" FORBIDDEN | src/routes/middleware.js:31 (via the helper at src/lib/errors.js:17) | middleware requireRole('student') |
| 404 | when `ctx.ovse.id !== 'SIMULATED'` | "Sample Aadhaar proofs exist only with the simulated UIDAI" NOT_FOUND | src/routes/student.js:100 (via the helper at src/lib/errors.js:18) | via notFound |
| 400 | when `!result.success` | "Request validation failed" BAD_REQUEST, with details [{path, message}] | src/routes/middleware.js:56 (via the helper at src/lib/errors.js:15) | via parse → badRequest |
| 200 | always | — | src/routes/student.js:102 | handler |
| 400 | when the request body is not valid JSON | "Request body is not valid JSON" BAD_REQUEST, body {error{code, message}} | src/routes/middleware.js:93 | error handler errorHandler |
| 413 | when the request body is larger than the body parser's limit | "Request body is too large" PAYLOAD_TOO_LARGE, body {error{code, message}} | src/routes/middleware.js:97 | error handler errorHandler |
| 415 | when the request body's content encoding is not supported | "Send the request body as uncompressed UTF-8 JSON" UNSUPPORTED_MEDIA_TYPE, body {error{code, message}} | src/routes/middleware.js:101 | error handler errorHandler |
| 500 | when any other error — an exception no check above answers | "Something went wrong. Please try again." INTERNAL, body {error{code, message}} | src/routes/middleware.js:105 | error handler errorHandler |

A thrown error (message / code above) is answered as {error{code, message, details (only when the error carries one — absent otherwise)}} — errorHandler (src/routes/middleware.js:84).

## Request fields

| Field | In | Required | Type / values | Read at |
|---|---|---|---|---|
| `scenario` | body | no | string (one of: MATCH, NAME_MISMATCH, DOB_MISMATCH, STALE) | src/routes/student.js:101 |

## Response fields

- 200: body {proof, simulated: true, scenario}

## Test cases

| # | Role | Input (synthetic) | Setup (create first) | Expected | Source | After the run |
|---|---|---|---|---|---|---|
| 1 | anonymous (no credential) | `POST /api/student/aadhaar/sample-proof; body {scenario: 'MATCH'}; no credential` | an Authorization value the guard rejects so that '!user' holds (malformed, expired, signed by another key or missing the claim it reads) | 401 — when !user — "Authentication required" UNAUTHORISED | src/lib/errors.js:16 (guard requireRole('student'), registered src/app.js:44) | passed: the case executor sent it as anonymous (no credential): 401 — as expected (status 401, code UNAUTHORISED, message) |
| 2 | authenticated, without role student | `POST /api/student/aadhaar/sample-proof; body {scenario: 'MATCH'}` | none | 403 — when !roles.includes(user.role) — "You are not authorised to perform this action" FORBIDDEN | src/lib/errors.js:17 (guard requireRole('student'), registered src/app.js:44) | passed: the case executor sent it as role institution_admin (requireRole('institution_admin')): 403 — as expected (status 403, code FORBIDDEN, message) |
| 3 | an authenticated caller whose account record is deleted (AT5_AUTH_HEADERS_STATE_DELETED) | `POST /api/student/aadhaar/sample-proof; body {scenario: 'MATCH'}` | the caller's own account record = deleted — credential AT5_AUTH_HEADERS_STATE_DELETED (until such an identity exists the case is not testable as that state) | 403 — when !record — "You are not authorised to perform this action" FORBIDDEN | src/lib/errors.js:17 | passed: the case executor sent it as a caller whose account record deleted: 403 — as expected (status 403, code FORBIDDEN, message) |
| 4 | STUDENT (role student (requireRole('student'))) | `POST /api/student/aadhaar/sample-proof; body {scenario: 'MATCH'}` | arrange stored data so that 'ctx.ovse.id !== 'SIMULATED'' holds (not identified from the code) | 404 — when ctx.ovse.id !== 'SIMULATED' — "Sample Aadhaar proofs exist only with the simulated UIDAI" NOT_FOUND | src/lib/errors.js:18 | not run — case executor: not arranged: 'ctx.ovse.id !== 'SIMULATED'' reads state the app builds from earlier requests (stored or in memory) and no field of this request sets it; this run does not chain earlier requests to build it for this case |
| 5 | STUDENT (role student (requireRole('student'))) | `POST /api/student/aadhaar/sample-proof; body {scenario: 'MATCH'}` | arrange stored data so that '!result.success' holds (not identified from the code) | 400 — when !result.success — "Request validation failed" BAD_REQUEST, with details [{path, message}] | src/lib/errors.js:15 | passed: 400 passed — test test_rule_400_bad_request_result_success (kept: passed against the live app, value assertion executed) |
| 6 | STUDENT (role student (requireRole('student'))) | `POST /api/student/aadhaar/sample-proof; body {scenario: 'MATCH'}` | preconditions (every error above false): the caller's account record ≠ deleted; the request is sent as JSON (Content-Type: application/json; an empty object {} when it carries no field) | 200 — body {proof, simulated: true, scenario} | src/routes/student.js:102 | passed: the case executor sent it as the run's default session: 200 — as expected (status 200, 3 field(s), 1 value(s), 1 planned value(s) matched (scenario)) |
