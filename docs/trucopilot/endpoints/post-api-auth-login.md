# POST /api/auth/login

_Generated from the code by TruCopilot — not verified by the owner._

Route registered at `src/routes/auth.js:27`; handler `inline handler (src/routes/auth.js)` in `src/routes/auth.js` lines 27-38.

## Who may call it

- public — no guard runs before the handler. conditions: via ctx.auth.login → unauthorised: 401 when !user \|\| expected.length !== candidate.length \|\| !timingSafeEqual(candidate, expected)

## Guards, in the order they run

| # | Guard | Kind | Registered | Defined | Answers |
|---|---|---|---|---|---|
| 1 | `via ctx.auth.login → unauthorised` | condition | the handler | src/lib/errors.js:16 | 401 when `!user \|\| expected.length !== candidate.length \|\| !timingSafeEqual(candidate, expected)` (src/auth/auth.js:43 (via the helper at src/lib/errors.js:16)) |

## Responses

| Status | When | Message / code | Where | From |
|---|---|---|---|---|
| 400 | when `!result.success` | "Request validation failed" BAD_REQUEST, with details [{path, message}] | src/routes/middleware.js:56 (via the helper at src/lib/errors.js:15) | via parse → badRequest |
| 200 | always | — | src/routes/auth.js:37 | handler |
| 400 | when the request body is not valid JSON | "Request body is not valid JSON" BAD_REQUEST, body {error{code, message}} | src/routes/middleware.js:93 | error handler errorHandler |
| 413 | when the request body is larger than the body parser's limit | "Request body is too large" PAYLOAD_TOO_LARGE, body {error{code, message}} | src/routes/middleware.js:97 | error handler errorHandler |
| 415 | when the request body's content encoding is not supported | "Send the request body as uncompressed UTF-8 JSON" UNSUPPORTED_MEDIA_TYPE, body {error{code, message}} | src/routes/middleware.js:101 | error handler errorHandler |
| 500 | when any other error — an exception no check above answers | "Something went wrong. Please try again." INTERNAL, body {error{code, message}} | src/routes/middleware.js:105 | error handler errorHandler |

A thrown error (message / code above) is answered as {error{code, message, details (only when the error carries one — absent otherwise)}} — errorHandler (src/routes/middleware.js:84).

## Request fields

| Field | In | Required | Type / values | Read at |
|---|---|---|---|---|
| `username` | body | yes — 400 when `the validator requires it` (validator) | string | src/routes/auth.js:28 |
| `password` | body | yes — 400 when `the validator requires it` (validator) | string | src/routes/auth.js:28 |

## Response fields

- 200: body {user{id, username, displayName, role, institutionId or null, studentId or null, organisation or null}, expiresAt, token (only when body.issueBearerToken)}

## Test cases

| # | Role | Input (synthetic) | Setup (create first) | Expected | Source | After the run |
|---|---|---|---|---|---|---|
| 1 | anyone, when !user \|\| expected.length !== candidate.length \|\| !timingSafeEqual(candidate, expected) | `POST /api/auth/login; body {username: 'Test username', password: <password>}` | no User the lookup finds: create none (for an id in the path, a well-formed id that was never created) | 401 — when !user \|\| expected.length !== candidate.length \|\| !timingSafeEqual(candidate, expected) — "Invalid username or password" UNAUTHORISED | src/lib/errors.js:16 | passed: 401 passed — test test_guard_401_unauthorised_user_expected_lengt (kept: passed against the live app, value assertion executed) |
| 2 | anyone (public) | `POST /api/auth/login; without password; without username; no credential` | none | 400 — when !result.success — "Request validation failed" BAD_REQUEST, with details [{path, message}] | src/lib/errors.js:15 | passed: the case executor sent it as anonymous (no credential): 400 — as expected (status 400, code BAD_REQUEST, message) |
| 3 | anyone (public) | `POST /api/auth/login; body {username: 'Test username', password: <password>}; no credential` | preconditions (every error above false): a User exists and matches (expected.length === candidate.length) — made by the run first (through the app's own operations when one creates it, else in the run's own database); the request is sent as JSON (Content-Type: application/json; an empty object {} when it carries no field) | 200 — body {user{id, username, displayName, role, institutionId or null, studentId or null, organisation or null}, expiresAt, token (only when body.issueBearerToken)} | src/routes/auth.js:37 | passed: the case executor sent it as anonymous (no credential): 200 — as expected (status 200, 2 field(s), 1 planned value(s) matched (username)) |
