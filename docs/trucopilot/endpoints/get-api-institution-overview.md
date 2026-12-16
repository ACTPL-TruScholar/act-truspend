# GET /api/institution/overview

_Generated from the code by TruCopilot — not verified by the owner._

Route registered at `src/routes/institution.js:35`; handler `inline handler (src/routes/institution.js)` in `src/routes/institution.js` lines 35-44.

## Who may call it

- role institution_admin only (requireRole('institution_admin')). conditions: via institutionOf → currentUser → unauthorised: 401 when !user
- test identity: INSTITUTION_ADMIN — role institution_admin (requireRole('institution_admin')) (credentials in `AT5_AUTH_HEADERS_INSTITUTION_ADMIN`) — provisioned in this run (a seeded synthetic user and the app's own session token, signed with the run's generated secret)

## Guards, in the order they run

| # | Guard | Kind | Registered | Defined | Answers |
|---|---|---|---|---|---|
| 1 | `requireRole('institution_admin')` | authenticates | src/app.js:45 | src/routes/middleware.js:27-34 | 401 when `!user` (src/routes/middleware.js:30 (via the helper at src/lib/errors.js:16)) |
| 2 | `requireRole('institution_admin')` | role institution_admin | src/app.js:45 | src/routes/middleware.js:27-34 | 403 when `!roles.includes(user.role)` (src/routes/middleware.js:31 (via the helper at src/lib/errors.js:17)) |
| 3 | `via institutionOf → currentUser → unauthorised` | condition | the handler | src/lib/errors.js:16 | 401 when `!user` (src/routes/middleware.js:30 (via the helper at src/lib/errors.js:16)) |

## Responses

| Status | When | Message / code | Where | From |
|---|---|---|---|---|
| 200 | always | — | src/routes/institution.js:39 | handler |
| 400 | when the request body is not valid JSON | "Request body is not valid JSON" BAD_REQUEST, body {error{code, message}} | src/routes/middleware.js:93 | error handler errorHandler |
| 413 | when the request body is larger than the body parser's limit | "Request body is too large" PAYLOAD_TOO_LARGE, body {error{code, message}} | src/routes/middleware.js:97 | error handler errorHandler |
| 415 | when the request body's content encoding is not supported | "Send the request body as uncompressed UTF-8 JSON" UNSUPPORTED_MEDIA_TYPE, body {error{code, message}} | src/routes/middleware.js:101 | error handler errorHandler |
| 500 | when any other error — an exception no check above answers | "Something went wrong. Please try again." INTERNAL, body {error{code, message}} | src/routes/middleware.js:105 | error handler errorHandler |

A thrown error (message / code above) is answered as {error{code, message, details (only when the error carries one — absent otherwise)}} — errorHandler (src/routes/middleware.js:84).

## Request fields

- none read by the handler

## Response fields

- 200: body {institution (the Institution document), summary{grants{total, byStatus (an object the code fills: one key per g.status, each with its value)}, committedPaise, utilisedPaise, heldPaise, availablePaise, byCategory[{category: "ONLINE_COURSE", label: "Online courses", utilisedPaise, count, grantedPaise, grants}, {category: "CERTIFICATION", label: "Certification fees", utilisedPaise, count, grantedPaise, grants}, {category: "EXAM_FEE", label: "Examination fees", utilisedPaise, count, grantedPaise, grants}, {category: "BOOKS", label: "Books and study material", utilisedPaise, count, grantedPaise, grants}, {category: "LEARNING_RESOURCES", label: "Learning resources", utilisedPaise, count, grantedPaise, grants}], decisions{APPROVED, FLAGGED, APPROVAL_REQUIRED, REJECTED}, reviews{pending, approved, rejected}, payments{completed, failed}, programmes[{programRef, programName, grants, committedPaise, utilisedPaise}]}, recentTransactions[{id, grantId, status, merchant, amountPaise, category, note or null, decision{outcome, summary, reasons, risk or null, riskUnavailableReason or null, consentVersion, decidedAt, decisionHash, ledgerTxId}, review{outcome, note, reviewedAt, reviewedBy ("TruSpend (automatic)" when txn.review.reviewerUserId === 'system', else txn.review.reviewerUserId), ledgerTxId} or null (null when not (txn.review)), payment or null, createdAt, updatedAt, student{id, name} (absent when not (audience === 'institution' && student))}]}

## Test cases

| # | Role | Input (synthetic) | Setup (create first) | Expected | Source | After the run |
|---|---|---|---|---|---|---|
| 1 | anonymous (no credential) | `GET /api/institution/overview; no credential` | an Authorization value the guard rejects so that '!user' holds (malformed, expired, signed by another key or missing the claim it reads) | 401 — when !user — "Authentication required" UNAUTHORISED | src/lib/errors.js:16 (guard requireRole('institution_admin'), registered src/app.js:45) | passed: the case executor sent it as anonymous (no credential): 401 — as expected (status 401, code UNAUTHORISED, message) |
| 2 | authenticated, without role institution_admin | `GET /api/institution/overview` | none | 403 — when !roles.includes(user.role) — "You are not authorised to perform this action" FORBIDDEN | src/lib/errors.js:17 (guard requireRole('institution_admin'), registered src/app.js:45) | passed: the case executor sent it as role student (requireRole('student')): 403 — as expected (status 403, code FORBIDDEN, message) |
| 3 | INSTITUTION_ADMIN (role institution_admin (requireRole('institution_admin'))) | `GET /api/institution/overview` | preconditions (every error above false): a Institution exists — made by the run first (through the app's own operations when one creates it, else in the run's own database) | 200 — body {institution (the Institution document), summary{grants{total, byStatus (an object the code fills: one key per g.status, each with its value)}, committedPaise, utilisedPaise, heldPaise, availablePaise, byCategory[{category: "ONLINE_COURSE", label: "Online courses", utilisedPaise, count, grantedPaise, grants}, {category: "CERTIFICATION", label: "Certification fees", utilisedPaise, count, grantedPaise, grants}, {category: "EXAM_FEE", label: "Examination fees", utilisedPaise, count, grantedPaise, grants}, {category: "BOOKS", label: "Books and study material", utilisedPaise, count, grantedPaise, grants}, {category: "LEARNING_RESOURCES", label: "Learning resources", utilisedPaise, count, grantedPaise, grants}], decisions{APPROVED, FLAGGED, APPROVAL_REQUIRED, REJECTED}, reviews{pending, approved, rejected}, payments{completed, failed}, programmes[{programRef, programName, grants, committedPaise, utilisedPaise}]}, recentTransactions[{id, grantId, status, merchant, amountPaise, category, note or null, decision{outcome, summary, reasons, risk or null, riskUnavailableReason or null, consentVersion, decidedAt, decisionHash, ledgerTxId}, review{outcome, note, reviewedAt, reviewedBy ("TruSpend (automatic)" when txn.review.reviewerUserId === 'system', else txn.review.reviewerUserId), ledgerTxId} or null (null when not (txn.review)), payment or null, createdAt, updatedAt, student{id, name} (absent when not (audience === 'institution' && student))}]} | src/routes/institution.js:39 | passed: the case executor sent it as role institution_admin (requireRole('institution_admin')): 200 — as expected (status 200, 3 field(s), list(s) with items: recentTransactions (8)) |
