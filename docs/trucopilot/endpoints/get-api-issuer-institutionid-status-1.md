# GET /api/issuer/{institutionId}/status/1

_Generated from the code by TruCopilot — not verified by the owner._

Route registered at `src/routes/public.js:34`; handler `inline handler (src/routes/public.js)` in `src/routes/public.js` lines 34-36.

## Who may call it

- public — no guard runs before the handler

## Guards, in the order they run

- none — no guard runs before the handler

## Responses

| Status | When | Message / code | Where | From |
|---|---|---|---|---|
| 400 | when `!result.success` | "Request validation failed" BAD_REQUEST, with details [{path, message}] | src/routes/middleware.js:56 (via the helper at src/lib/errors.js:15) | via parse → badRequest |
| 200 | always | — | src/routes/public.js:35 | handler |
| 400 | when the request body is not valid JSON | "Request body is not valid JSON" BAD_REQUEST, body {error{code, message}} | src/routes/middleware.js:93 | error handler errorHandler |
| 413 | when the request body is larger than the body parser's limit | "Request body is too large" PAYLOAD_TOO_LARGE, body {error{code, message}} | src/routes/middleware.js:97 | error handler errorHandler |
| 415 | when the request body's content encoding is not supported | "Send the request body as uncompressed UTF-8 JSON" UNSUPPORTED_MEDIA_TYPE, body {error{code, message}} | src/routes/middleware.js:101 | error handler errorHandler |
| 500 | when any other error — an exception no check above answers | "Something went wrong. Please try again." INTERNAL, body {error{code, message}} | src/routes/middleware.js:105 | error handler errorHandler |

A thrown error (message / code above) is answered as {error{code, message, details (only when the error carries one — absent otherwise)}} — errorHandler (src/routes/middleware.js:84).

## Request fields

| Field | In | Required | Type / values | Read at |
|---|---|---|---|---|
| `institutionId` | params | yes (path parameter) | — | src/routes/public.js:35 |

## Response fields

- 200: body: application/vc+jwt (not JSON) — the text built by ctx.issuer.statusListCredential(parse(idParam, req.params.institutionId)) — made as signJwt({typ: "vc+jwt", kid}, {@context: ["https://www.w3.org/ns/credentials/v2"], id, type: ["VerifiableCredential", "BitstringStatusListCredential"], issuer, validFrom, credentialSubject{id, type: "BitstringStatusList", statusPurpose: "revocation", encodedList}}, this.keys.issuerKey(institutionId)) (src/vc/issuer.js:208)

## Test cases

| # | Role | Input (synthetic) | Setup (create first) | Expected | Source | After the run |
|---|---|---|---|---|---|---|
| 1 | anyone (public) | `GET /api/issuer/!/status/1; no credential` | none | 400 — when !result.success — "Request validation failed" BAD_REQUEST, with details [{path, message}] | src/lib/errors.js:15 | passed: the case executor sent it as anonymous (no credential): 400 — as expected (status 400, code BAD_REQUEST, message) |
| 2 | anyone (public) | `GET /api/issuer/<institutionId>/status/1; no credential` | preconditions (every error above false): a Institution exists — made by the run first (through the app's own operations when one creates it, else in the run's own database) | 200 — body: application/vc+jwt (not JSON) — the text built by ctx.issuer.statusListCredential(parse(idParam, req.params.institutionId)) — made as signJwt({typ: "vc+jwt", kid}, {@context: ["https://www.w3.org/ns/credentials/v2"], id, type: ["VerifiableCredential", "BitstringStatusListCredential"], issuer, validFrom, credentialSubject{id, type: "BitstringStatusList", statusPurpose: "revocation", encodedList}}, this.keys.issuerKey(institutionId)) (src/vc/issuer.js:208) | src/routes/public.js:35 | passed: the case executor sent it as anonymous (no credential): 200 — as expected (status 200, content type, a signed token: header (alg) and 6 claim(s) decoded) |
