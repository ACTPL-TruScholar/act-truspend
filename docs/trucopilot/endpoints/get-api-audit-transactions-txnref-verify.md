# GET /api/audit/transactions/{txnRef}/verify

_Generated from the code by TruCopilot — not verified by the owner._

Route registered at `src/routes/audit.js:50`; handler `inline handler (src/routes/audit.js)` in `src/routes/audit.js` lines 50-52.

## Who may call it

- role auditor, institution_admin only (requireRole(…)). conditions: via scopeOf → currentUser → unauthorised: 401 when !user
- test identity: AUDITOR_INSTITUTION_ADMI — role auditor, institution_admin (requireRole(…)) (credentials in `AT5_AUTH_HEADERS_AUDITOR_INSTITUTION_ADMI`) — provisioned in this run (a seeded synthetic user and the app's own session token, signed with the run's generated secret)

## Guards, in the order they run

| # | Guard | Kind | Registered | Defined | Answers |
|---|---|---|---|---|---|
| 1 | `requireRole(…)` | authenticates | src/app.js:46 | src/routes/middleware.js:27-34 | 401 when `!user` (src/routes/middleware.js:30 (via the helper at src/lib/errors.js:16)) |
| 2 | `requireRole(…)` | role auditor, institution_admin | src/app.js:46 | src/routes/middleware.js:27-34 | 403 when `!roles.includes(user.role)` (src/routes/middleware.js:31 (via the helper at src/lib/errors.js:17)) |
| 3 | `via scopeOf → currentUser → unauthorised` | condition | the handler | src/lib/errors.js:16 | 401 when `!user` (src/routes/middleware.js:30 (via the helper at src/lib/errors.js:16)) |

## Responses

| Status | When | Message / code | Where | From |
|---|---|---|---|---|
| 400 | when `!result.success` | "Request validation failed" BAD_REQUEST, with details [{path, message}] | src/routes/middleware.js:56 (via the helper at src/lib/errors.js:15) | via parse → badRequest |
| 200 | always | — | src/routes/audit.js:51 | handler |
| 400 | when the request body is not valid JSON | "Request body is not valid JSON" BAD_REQUEST, body {error{code, message}} | src/routes/middleware.js:93 | error handler errorHandler |
| 413 | when the request body is larger than the body parser's limit | "Request body is too large" PAYLOAD_TOO_LARGE, body {error{code, message}} | src/routes/middleware.js:97 | error handler errorHandler |
| 415 | when the request body's content encoding is not supported | "Send the request body as uncompressed UTF-8 JSON" UNSUPPORTED_MEDIA_TYPE, body {error{code, message}} | src/routes/middleware.js:101 | error handler errorHandler |
| 500 | when any other error — an exception no check above answers | "Something went wrong. Please try again." INTERNAL, body {error{code, message}} | src/routes/middleware.js:105 | error handler errorHandler |

A thrown error (message / code above) is answered as {error{code, message, details (only when the error carries one — absent otherwise)}} — errorHandler (src/routes/middleware.js:84).

## Request fields

| Field | In | Required | Type / values | Read at |
|---|---|---|---|---|
| `txnRef` | params | yes (path parameter) | — | src/routes/audit.js:51 |

## Response fields

- 200: body {txnRef, grantId, verified, checks[{id: "anchored", label: "Decision recorded on DRUNIX", passed, detail}, {id: "decisionHash", label: "Decision record integrity", passed, detail} (only when onChain), {id: "fields", label: "Amount, category and outcome", passed, detail} (only when onChain), {id: "review", label: "Review decision", passed, detail} (only when onChain and txn.review), {id: "utilisation", label: "Utilisation and UPI reference", passed, detail} (only when onChain and txn.payment?.status === 'SUCCESS')], offChain{decisionRecord{txnRef, grantId, amountPaise, category, merchantId, merchantVpa, outcome, reasons[{code, source, effect, message}], riskScore or null, riskModelVersion or null, consentVersion, policyHash, decidedAt}, recomputedHash}, onChain or null}

## Test cases

| # | Role | Input (synthetic) | Setup (create first) | Expected | Source | After the run |
|---|---|---|---|---|---|---|
| 1 | anonymous (no credential) | `GET /api/audit/transactions/<txnRef>/verify; no credential` | an Authorization value the guard rejects so that '!user' holds (malformed, expired, signed by another key or missing the claim it reads) | 401 — when !user — "Authentication required" UNAUTHORISED | src/lib/errors.js:16 (guard requireRole(…), registered src/app.js:46) | passed: the case executor sent it as anonymous (no credential): 401 — as expected (status 401, code UNAUTHORISED, message) |
| 2 | authenticated, without role auditor, institution_admin | `GET /api/audit/transactions/<txnRef>/verify` | none | 403 — when !roles.includes(user.role) — "You are not authorised to perform this action" FORBIDDEN | src/lib/errors.js:17 (guard requireRole(…), registered src/app.js:46) | passed: the case executor sent it as role student (requireRole('student')): 403 — as expected (status 403, code FORBIDDEN, message) |
| 3 | AUDITOR_INSTITUTION_ADMI (role auditor, institution_admin (requireRole(…))) | `GET /api/audit/transactions/!/verify` | none | 400 — when !result.success — "Request validation failed" BAD_REQUEST, with details [{path, message}] | src/lib/errors.js:15 | passed: the case executor sent it as role auditor, institution_admin (requireRole(…)): 400 — as expected (status 400, code BAD_REQUEST, message) |
| 4 | AUDITOR_INSTITUTION_ADMI (role auditor, institution_admin (requireRole(…))) | `GET /api/audit/transactions/<txnRef>/verify` | preconditions (every error above false): a Transaction exists — made by the run first (through the app's own operations when one creates it, else in the run's own database) | 200 — body {txnRef, grantId, verified, checks[{id: "anchored", label: "Decision recorded on DRUNIX", passed, detail}, {id: "decisionHash", label: "Decision record integrity", passed, detail} (only when onChain), {id: "fields", label: "Amount, category and outcome", passed, detail} (only when onChain), {id: "review", label: "Review decision", passed, detail} (only when onChain and txn.review), {id: "utilisation", label: "Utilisation and UPI reference", passed, detail} (only when onChain and txn.payment?.status === 'SUCCESS')], offChain{decisionRecord{txnRef, grantId, amountPaise, category, merchantId, merchantVpa, outcome, reasons[{code, source, effect, message}], riskScore or null, riskModelVersion or null, consentVersion, policyHash, decidedAt}, recomputedHash}, onChain or null} | src/routes/audit.js:51 | passed: the case executor sent it as role auditor, institution_admin (requireRole(…)): 200 — as expected (status 200, 5 field(s), 1 planned value(s) matched (txnRef), list(s) with items: checks (3)) |
