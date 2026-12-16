# POST /api/auth/logout

_Generated from the code by TruCopilot — not verified by the owner._

Route registered at `src/routes/auth.js:40`; handler `inline handler (src/routes/auth.js)` in `src/routes/auth.js` lines 40-43.

## Who may call it

- public — no guard runs before the handler

## Guards, in the order they run

- none — no guard runs before the handler

## Responses

| Status | When | Message / code | Where | From |
|---|---|---|---|---|
| 204 | always | — | src/routes/auth.js:42 | handler |
| 400 | when the request body is not valid JSON | "Request body is not valid JSON" BAD_REQUEST, body {error{code, message}} | src/routes/middleware.js:93 | error handler errorHandler |
| 413 | when the request body is larger than the body parser's limit | "Request body is too large" PAYLOAD_TOO_LARGE, body {error{code, message}} | src/routes/middleware.js:97 | error handler errorHandler |
| 415 | when the request body's content encoding is not supported | "Send the request body as uncompressed UTF-8 JSON" UNSUPPORTED_MEDIA_TYPE, body {error{code, message}} | src/routes/middleware.js:101 | error handler errorHandler |
| 500 | when any other error — an exception no check above answers | "Something went wrong. Please try again." INTERNAL, body {error{code, message}} | src/routes/middleware.js:105 | error handler errorHandler |

A thrown error (message / code above) is answered as {error{code, message, details (only when the error carries one — absent otherwise)}} — errorHandler (src/routes/middleware.js:84).

## Request fields

- none read by the handler

## Response fields

- 204: no body

## Test cases

| # | Role | Input (synthetic) | Setup (create first) | Expected | Source | After the run |
|---|---|---|---|---|---|---|
| 1 | anyone (public) | `POST /api/auth/logout; no credential` | preconditions: the request is sent as JSON (Content-Type: application/json; an empty object {} when it carries no field) | 204 — no body | src/routes/auth.js:42 | passed: the case executor sent it as anonymous (no credential): 204 — as expected (status 204, empty body) |
