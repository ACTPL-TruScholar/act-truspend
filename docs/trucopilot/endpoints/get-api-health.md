# GET /api/health

_Generated from the code by TruCopilot — not verified by the owner._

Route registered at `src/routes/public.js:9`; handler `inline handler (src/routes/public.js)` in `src/routes/public.js` lines 9-27.

## Who may call it

- public — no guard runs before the handler

## Guards, in the order they run

- none — no guard runs before the handler

## Responses

| Status | When | Message / code | Where | From |
|---|---|---|---|---|
| 200 | always | — | src/routes/public.js:19 | handler |
| 400 | when the request body is not valid JSON | "Request body is not valid JSON" BAD_REQUEST, body {error{code, message}} | src/routes/middleware.js:93 | error handler errorHandler |
| 413 | when the request body is larger than the body parser's limit | "Request body is too large" PAYLOAD_TOO_LARGE, body {error{code, message}} | src/routes/middleware.js:97 | error handler errorHandler |
| 415 | when the request body's content encoding is not supported | "Send the request body as uncompressed UTF-8 JSON" UNSUPPORTED_MEDIA_TYPE, body {error{code, message}} | src/routes/middleware.js:101 | error handler errorHandler |
| 500 | when any other error — an exception no check above answers | "Something went wrong. Please try again." INTERNAL, body {error{code, message}} | src/routes/middleware.js:105 | error handler errorHandler |

A thrown error (message / code above) is answered as {error{code, message, details (only when the error carries one — absent otherwise)}} — errorHandler (src/routes/middleware.js:84).

## Request fields

- none read by the handler

## Response fields

- 200: body {status: "ok" or "degraded", time, ledger{mode: "local", network: "DRUNIX local simulator", reachable}, database{reachable}, guardianAi{reachable: false or true, modelVersion or null}, paymentRail: "UPI (simulated PSP)"}

## Test cases

| # | Role | Input (synthetic) | Setup (create first) | Expected | Source | After the run |
|---|---|---|---|---|---|---|
| 1 | anyone (public) | `GET /api/health; no credential` | none | 200 — body {status: "ok" or "degraded", time, ledger{mode: "local", network: "DRUNIX local simulator", reachable}, database{reachable}, guardianAi{reachable: false or true, modelVersion or null}, paymentRail: "UPI (simulated PSP)"} | src/routes/public.js:19 | passed: the case executor sent it as anonymous (no credential): 200 — as expected (status 200, 6 field(s), 3 value(s)) |
