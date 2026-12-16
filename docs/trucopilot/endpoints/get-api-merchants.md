# GET /api/merchants

_Generated from the code by TruCopilot — not verified by the owner._

Route registered at `src/routes/public.js:49`; handler `inline handler (src/routes/public.js)` in `src/routes/public.js` lines 49-51.

## Who may call it

- role student, institution_admin, auditor only (requireRole(…))
- test identity: STUDENT_INSTITUTION_ADMI — role student, institution_admin, auditor (requireRole(…)) (credentials in `AT5_AUTH_HEADERS_STUDENT_INSTITUTION_ADMI`)

## Guards, in the order they run

| # | Guard | Kind | Registered | Defined | Answers |
|---|---|---|---|---|---|
| 1 | `requireRole(…)` | authenticates | src/routes/public.js:49 | src/routes/middleware.js:27-34 | 401 when `!user` (src/routes/middleware.js:30 (via the helper at src/lib/errors.js:16)) |
| 2 | `requireRole(…)` | role student, institution_admin, auditor | src/routes/public.js:49 | src/routes/middleware.js:27-34 | 403 when `!roles.includes(user.role)` (src/routes/middleware.js:31 (via the helper at src/lib/errors.js:17)) |

## Responses

| Status | When | Message / code | Where | From |
|---|---|---|---|---|
| 200 | always | — | src/routes/public.js:50 | handler |
| 400 | when the request body is not valid JSON | "Request body is not valid JSON" BAD_REQUEST, body {error{code, message}} | src/routes/middleware.js:93 | error handler errorHandler |
| 413 | when the request body is larger than the body parser's limit | "Request body is too large" PAYLOAD_TOO_LARGE, body {error{code, message}} | src/routes/middleware.js:97 | error handler errorHandler |
| 415 | when the request body's content encoding is not supported | "Send the request body as uncompressed UTF-8 JSON" UNSUPPORTED_MEDIA_TYPE, body {error{code, message}} | src/routes/middleware.js:101 | error handler errorHandler |
| 500 | when any other error — an exception no check above answers | "Something went wrong. Please try again." INTERNAL, body {error{code, message}} | src/routes/middleware.js:105 | error handler errorHandler |

A thrown error (message / code above) is answered as {error{code, message, details (only when the error carries one — absent otherwise)}} — errorHandler (src/routes/middleware.js:84).

## Request fields

- none read by the handler

## Response fields

- 200: body {merchants[the Merchant document]}

## Test cases

| # | Role | Input (synthetic) | Setup (create first) | Expected | Source | After the run |
|---|---|---|---|---|---|---|
| 1 | anonymous (no credential) | `GET /api/merchants; no credential` | an Authorization value the guard rejects so that '!user' holds (malformed, expired, signed by another key or missing the claim it reads) | 401 — when !user — "Authentication required" UNAUTHORISED | src/lib/errors.js:16 (guard requireRole(…), registered src/routes/public.js:49) | passed: the case executor sent it as anonymous (no credential): 401 — as expected (status 401, code UNAUTHORISED, message) |
| 2 | authenticated, without role student, institution_admin, auditor | `GET /api/merchants` | none | 403 — when !roles.includes(user.role) — "You are not authorised to perform this action" FORBIDDEN | src/lib/errors.js:17 (guard requireRole(…), registered src/routes/public.js:49) | not run — case executor: identity not provisioned: no usable caller of that population without the role |
| 3 | STUDENT_INSTITUTION_ADMI (role student, institution_admin, auditor (requireRole(…))) | `GET /api/merchants` | none | 200 — body {merchants[the Merchant document]} | src/routes/public.js:50 | passed: the case executor sent it as the run's default session: 200 — as expected (status 200, 1 field(s), list(s) with items: merchants (11)) |
