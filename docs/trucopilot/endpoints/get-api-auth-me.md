# GET /api/auth/me

_Generated from the code by TruCopilot — not verified by the owner._

Route registered at `src/routes/auth.js:45`; handler `inline handler (src/routes/auth.js)` in `src/routes/auth.js` lines 45-47.

## Who may call it

- any authenticated caller. conditions: via currentUser → unauthorised: 401 when !user
- test identity: USER — any authenticated user (credentials in `AT5_AUTH_HEADERS_USER`)

## Guards, in the order they run

| # | Guard | Kind | Registered | Defined | Answers |
|---|---|---|---|---|---|
| 1 | `via currentUser → unauthorised` | condition | the handler | src/lib/errors.js:16 | 401 when `!user` (src/routes/middleware.js:38 (via the helper at src/lib/errors.js:16)) |

## Responses

| Status | When | Message / code | Where | From |
|---|---|---|---|---|
| 401 | when `!user` | "Authentication required" UNAUTHORISED | src/routes/middleware.js:38 (via the helper at src/lib/errors.js:16) | via currentUser → unauthorised |
| 200 | always | — | src/routes/auth.js:46 | handler |
| 400 | when the request body is not valid JSON | "Request body is not valid JSON" BAD_REQUEST, body {error{code, message}} | src/routes/middleware.js:93 | error handler errorHandler |
| 413 | when the request body is larger than the body parser's limit | "Request body is too large" PAYLOAD_TOO_LARGE, body {error{code, message}} | src/routes/middleware.js:97 | error handler errorHandler |
| 415 | when the request body's content encoding is not supported | "Send the request body as uncompressed UTF-8 JSON" UNSUPPORTED_MEDIA_TYPE, body {error{code, message}} | src/routes/middleware.js:101 | error handler errorHandler |
| 500 | when any other error — an exception no check above answers | "Something went wrong. Please try again." INTERNAL, body {error{code, message}} | src/routes/middleware.js:105 | error handler errorHandler |

A thrown error (message / code above) is answered as {error{code, message, details (only when the error carries one — absent otherwise)}} — errorHandler (src/routes/middleware.js:84).

## Request fields

- none read by the handler

## Response fields

- 200: body {user{id, username, displayName, role, institutionId or null, studentId or null, organisation or null}}

## Test cases

| # | Role | Input (synthetic) | Setup (create first) | Expected | Source | After the run |
|---|---|---|---|---|---|---|
| 1 | an authenticated caller, when !user | `GET /api/auth/me` | arrange stored data so that '!user' holds (not identified from the code) | 401 — when !user — "Authentication required" UNAUTHORISED | src/lib/errors.js:16 | passed: the case executor sent it as anonymous (no credential): 401 — as expected (status 401, code UNAUTHORISED, message) |
| 2 | USER (any authenticated user) | `GET /api/auth/me` | none | 200 — body {user{id, username, displayName, role, institutionId or null, studentId or null, organisation or null}} | src/routes/auth.js:46 | passed: the case executor sent it as the run's default session: 200 — as expected (status 200, 1 field(s)) |
