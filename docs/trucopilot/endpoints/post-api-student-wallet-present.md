# POST /api/student/wallet/present

_Generated from the code by TruCopilot — not verified by the owner._

Route registered at `src/routes/student.js:106`; handler `inline handler (src/routes/student.js)` in `src/routes/student.js` lines 106-115.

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
| 400 | when `!result.success` | "Request validation failed" BAD_REQUEST, with details [{path, message}] | src/routes/middleware.js:56 (via the helper at src/lib/errors.js:15) | via parse → badRequest |
| 404 | when `body.audience !== ctx.verifierAudience` | "Unknown verifier" NOT_FOUND | src/routes/student.js:109 (via the helper at src/lib/errors.js:18) | via notFound |
| 200 | always | — | src/routes/student.js:114 | handler |
| 400 | when the request body is not valid JSON | "Request body is not valid JSON" BAD_REQUEST, body {error{code, message}} | src/routes/middleware.js:93 | error handler errorHandler |
| 413 | when the request body is larger than the body parser's limit | "Request body is too large" PAYLOAD_TOO_LARGE, body {error{code, message}} | src/routes/middleware.js:97 | error handler errorHandler |
| 415 | when the request body's content encoding is not supported | "Send the request body as uncompressed UTF-8 JSON" UNSUPPORTED_MEDIA_TYPE, body {error{code, message}} | src/routes/middleware.js:101 | error handler errorHandler |
| 500 | when any other error — an exception no check above answers | "Something went wrong. Please try again." INTERNAL, body {error{code, message}} | src/routes/middleware.js:105 | error handler errorHandler |

A thrown error (message / code above) is answered as {error{code, message, details (only when the error carries one — absent otherwise)}} — errorHandler (src/routes/middleware.js:84).

## Request fields

| Field | In | Required | Type / values | Read at |
|---|---|---|---|---|
| `credentialId` | body | yes — 400 when `the validator requires it` (validator) | string | src/routes/student.js:108 |
| `disclose` | body | yes — 400 when `the validator requires it` (validator) | array | src/routes/student.js:108 |
| `nonce` | body | yes — 400 when `the validator requires it` (validator) | string | src/routes/student.js:108 |
| `audience` | body | yes — 400 when `the validator requires it` (validator) | string | src/routes/student.js:108 |

## Response fields

- 200: body {presentation (a JSON text of {format: "bbs-2023", verifiableCredential, holderBinding} when credential.verifiableCredential, else the text presentSdJwt(…) returns), disclosed}

## Test cases

| # | Role | Input (synthetic) | Setup (create first) | Expected | Source | After the run |
|---|---|---|---|---|---|---|
| 1 | anonymous (no credential) | `POST /api/student/wallet/present; body {credentialId: <id>, disclose: [], nonce: '00000000-0000-4000-8000-000000000001', audience: 'http://localhost:5173/api/verifier'}; no credential` | an Authorization value the guard rejects so that '!user' holds (malformed, expired, signed by another key or missing the claim it reads) | 401 — when !user — "Authentication required" UNAUTHORISED | src/lib/errors.js:16 (guard requireRole('student'), registered src/app.js:44) | passed: the case executor sent it as anonymous (no credential): 401 — as expected (status 401, code UNAUTHORISED, message) |
| 2 | authenticated, without role student | `POST /api/student/wallet/present; body {credentialId: <id>, disclose: [], nonce: '00000000-0000-4000-8000-000000000001', audience: 'http://localhost:5173/api/verifier'}` | none | 403 — when !roles.includes(user.role) — "You are not authorised to perform this action" FORBIDDEN | src/lib/errors.js:17 (guard requireRole('student'), registered src/app.js:44) | passed: the case executor sent it as role institution_admin (requireRole('institution_admin')): 403 — as expected (status 403, code FORBIDDEN, message) |
| 3 | an authenticated caller whose account record is deleted (AT5_AUTH_HEADERS_STATE_DELETED) | `POST /api/student/wallet/present; body {credentialId: <id>, disclose: [], nonce: '00000000-0000-4000-8000-000000000001', audience: 'http://localhost:5173/api/verifier'}` | the caller's own account record = deleted — credential AT5_AUTH_HEADERS_STATE_DELETED (until such an identity exists the case is not testable as that state) | 403 — when !record — "You are not authorised to perform this action" FORBIDDEN | src/lib/errors.js:17 | passed: the case executor sent it as a caller whose account record deleted: 403 — as expected (status 403, code FORBIDDEN, message) |
| 4 | STUDENT (role student (requireRole('student'))) | `POST /api/student/wallet/present; without audience; without credentialId; without disclose; without nonce` | none | 400 — when !result.success — "Request validation failed" BAD_REQUEST, with details [{path, message}] | src/lib/errors.js:15 | passed: the case executor sent it as role student (requireRole('student')): 400 — as expected (status 400, code BAD_REQUEST, message) |
| 5 | STUDENT (role student (requireRole('student'))) | `POST /api/student/wallet/present; body {credentialId: <id>, disclose: [], nonce: '00000000-0000-4000-8000-000000000001', audience: 'http://other-localhost:5173/api/verifier'}` | arrange stored data so that 'body.audience !== ctx.verifierAudience' holds (not identified from the code) | 404 — when body.audience !== ctx.verifierAudience — "Unknown verifier" NOT_FOUND | src/lib/errors.js:18 | passed: the case executor sent it as role student (requireRole('student')): 404 — as expected (status 404, code NOT_FOUND, message) |
| 6 | STUDENT (role student (requireRole('student'))) | `POST /api/student/wallet/present; body {credentialId: <id>, disclose: [], nonce: '00000000-0000-4000-8000-000000000001', audience: 'http://localhost:5173/api/verifier'}` | preconditions (every error above false): the caller's account record ≠ deleted; Wallet.credentials.find ≠ False; the request is sent as JSON (Content-Type: application/json; an empty object {} when it carries no field); audience equals ctx.verifierAudience (= '${config.publicBaseUrl}/api/verifier' (src/context.js:40)) (= http://localhost:5173/api/verifier) — the app's own value, never an invented one | 200 — body {presentation (a JSON text of {format: "bbs-2023", verifiableCredential, holderBinding} when credential.verifiableCredential, else the text presentSdJwt(…) returns), disclosed} | src/routes/student.js:114 | passed: the case executor sent it as the run's default session: 200 — as expected (status 200, 2 field(s)) |
