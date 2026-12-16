# POST /api/dev/reset

_Generated from the code by TruCopilot — not verified by the owner._

Route registered at `src/app.js:47`; handler `inline handler (src/app.js)` in `src/app.js` lines 47-52.

## Who may call it

- role institution_admin only (requireRole('institution_admin')). conditions: via forbidden: 403 when !ctx.config.allowDemoReset
- test identity: INSTITUTION_ADMIN — role institution_admin (requireRole('institution_admin')) (credentials in `AT5_AUTH_HEADERS_INSTITUTION_ADMIN`) — provisioned in this run (a seeded synthetic user and the app's own session token, signed with the run's generated secret)

## Guards, in the order they run

| # | Guard | Kind | Registered | Defined | Answers |
|---|---|---|---|---|---|
| 1 | `requireRole('institution_admin')` | authenticates | src/app.js:47 | src/routes/middleware.js:27-34 | 401 when `!user` (src/routes/middleware.js:30 (via the helper at src/lib/errors.js:16)) |
| 2 | `requireRole('institution_admin')` | role institution_admin | src/app.js:47 | src/routes/middleware.js:27-34 | 403 when `!roles.includes(user.role)` (src/routes/middleware.js:31 (via the helper at src/lib/errors.js:17)) |
| 3 | `via forbidden` | condition | the handler | src/lib/errors.js:17 | 403 when `!ctx.config.allowDemoReset` (src/app.js:48 (via the helper at src/lib/errors.js:17)) |

## Responses

| Status | When | Message / code | Where | From |
|---|---|---|---|---|
| 403 | when `!roles.includes(user.role)` | "You are not authorised to perform this action" FORBIDDEN | src/routes/middleware.js:31 (via the helper at src/lib/errors.js:17) | middleware requireRole('institution_admin') |
| 200 | always | — | src/app.js:51 | handler |
| 400 | when the request body is not valid JSON | "Request body is not valid JSON" BAD_REQUEST, body {error{code, message}} | src/routes/middleware.js:93 | error handler errorHandler |
| 413 | when the request body is larger than the body parser's limit | "Request body is too large" PAYLOAD_TOO_LARGE, body {error{code, message}} | src/routes/middleware.js:97 | error handler errorHandler |
| 415 | when the request body's content encoding is not supported | "Send the request body as uncompressed UTF-8 JSON" UNSUPPORTED_MEDIA_TYPE, body {error{code, message}} | src/routes/middleware.js:101 | error handler errorHandler |
| 500 | when any other error — an exception no check above answers | "Something went wrong. Please try again." INTERNAL, body {error{code, message}} | src/routes/middleware.js:105 | error handler errorHandler |

A thrown error (message / code above) is answered as {error{code, message, details (only when the error carries one — absent otherwise)}} — errorHandler (src/routes/middleware.js:84).

## Request fields

- none read by the handler

## Response fields

- 200: body {reset: true}

## Test cases

| # | Role | Input (synthetic) | Setup (create first) | Expected | Source | After the run |
|---|---|---|---|---|---|---|
| 1 | anonymous (no credential) | `POST /api/dev/reset; no credential` | an Authorization value the guard rejects so that '!user' holds (malformed, expired, signed by another key or missing the claim it reads) | 401 — when !user — "Authentication required" UNAUTHORISED | src/lib/errors.js:16 (guard requireRole('institution_admin'), registered src/app.js:47) | passed: the case executor sent it as anonymous (no credential): 401 — as expected (status 401, code UNAUTHORISED, message) |
| 2 | authenticated, without role institution_admin | `POST /api/dev/reset` | none | 403 — when !roles.includes(user.role) — "You are not authorised to perform this action" FORBIDDEN | src/lib/errors.js:17 (guard requireRole('institution_admin'), registered src/app.js:47) | passed: the case executor sent it as role student (requireRole('student')): 403 — as expected (status 403, code FORBIDDEN, message) |
| 3 | an authenticated caller, when !ctx.config.allowDemoReset | `POST /api/dev/reset` | arrange stored data so that '!ctx.config.allowDemoReset' holds (not identified from the code) | 403 — when !ctx.config.allowDemoReset — "Demo reset is disabled" FORBIDDEN | src/lib/errors.js:17 | not run — case executor: needs the app started with its setting 'allowDemoReset' the other way ('!ctx.config.allowDemoReset') — the run starts the app once, with the value its recipe gives |
| 4 | INSTITUTION_ADMIN (role institution_admin (requireRole('institution_admin'))) | `POST /api/dev/reset` | preconditions: the request is sent as JSON (Content-Type: application/json; an empty object {} when it carries no field) | 200 — body {reset: true} | src/app.js:51 | not run — case executor: not called: a destructive endpoint (its route is a reset action in a dev namespace) — it would wipe the run's data |
