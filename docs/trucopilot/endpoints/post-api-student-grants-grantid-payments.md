# POST /api/student/grants/{grantId}/payments

_Generated from the code by TruCopilot — not verified by the owner._

Route registered at `src/routes/student.js:131`; handler `inline handler (src/routes/student.js)` in `src/routes/student.js` lines 131-140.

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
| 201 | always | — | src/routes/student.js:136 | handler |
| 400 | when the request body is not valid JSON | "Request body is not valid JSON" BAD_REQUEST, body {error{code, message}} | src/routes/middleware.js:93 | error handler errorHandler |
| 413 | when the request body is larger than the body parser's limit | "Request body is too large" PAYLOAD_TOO_LARGE, body {error{code, message}} | src/routes/middleware.js:97 | error handler errorHandler |
| 415 | when the request body's content encoding is not supported | "Send the request body as uncompressed UTF-8 JSON" UNSUPPORTED_MEDIA_TYPE, body {error{code, message}} | src/routes/middleware.js:101 | error handler errorHandler |
| 500 | when any other error — an exception no check above answers | "Something went wrong. Please try again." INTERNAL, body {error{code, message}} | src/routes/middleware.js:105 | error handler errorHandler |

A thrown error (message / code above) is answered as {error{code, message, details (only when the error carries one — absent otherwise)}} — errorHandler (src/routes/middleware.js:84).

## Request fields

| Field | In | Required | Type / values | Read at |
|---|---|---|---|---|
| `grantId` | params | yes (path parameter) | — | src/routes/student.js:134 |
| `merchantVpa` | body | yes — 400 when `the validator requires it` (validator) | string | src/routes/student.js:133 |
| `amountPaise` | body | yes — 400 when `the validator requires it` (validator) | integer | src/routes/student.js:133 |
| `category` | body | yes — 400 when `the validator requires it` (validator) | string (one of: ONLINE_COURSE, CERTIFICATION, EXAM_FEE, BOOKS, LEARNING_RESOURCES) | src/routes/student.js:133 |
| `note` | body | no | string | src/routes/student.js:133 |

## Response fields

- 201: body {transaction{id, grantId, status, merchant, amountPaise, category, note or null, decision{outcome, summary, reasons, risk or null, riskUnavailableReason or null, consentVersion, decidedAt, decisionHash, ledgerTxId}, review{outcome, note, reviewedAt, reviewedBy ("TruSpend (automatic)" when txn.review.reviewerUserId === 'system', else txn.review.reviewerUserId when audience === 'institution', else "Grants office"), ledgerTxId} or null (null when not (txn.review)), payment or null, createdAt, updatedAt, student{id, name} (absent when not (audience === 'institution' && student))}, grant{id, programName, programRef, status, statusReason or null, institution{id, name, shortName}, sponsorName, amountPaise, utilisedPaise, heldPaise, availablePaise, validFrom, validUntil, daysRemaining, consentVersion, policyHash, policy, eligibility{verifiedAt, issuerDid, disclosedClaims, checks, identity{method, provider, verifiedAt, resultHash} or null (null when not (grant.eligibility.identity))} or null (null when not (grant.eligibility)), studentConsent or null, beneficiaryRef, ledger, createdAt, updatedAt, student{id, name, programme, yearOfStudy} (absent when not (student))}}

## Test cases

| # | Role | Input (synthetic) | Setup (create first) | Expected | Source | After the run |
|---|---|---|---|---|---|---|
| 1 | anonymous (no credential) | `POST /api/student/grants/<grantId>/payments; body {merchantVpa: 'aa@aa', amountPaise: 100, category: 'ONLINE_COURSE', note: 'Test note'}; no credential` | an Authorization value the guard rejects so that '!user' holds (malformed, expired, signed by another key or missing the claim it reads) | 401 — when !user — "Authentication required" UNAUTHORISED | src/lib/errors.js:16 (guard requireRole('student'), registered src/app.js:44) | passed: the case executor sent it as anonymous (no credential): 401 — as expected (status 401, code UNAUTHORISED, message) |
| 2 | authenticated, without role student | `POST /api/student/grants/<grantId>/payments; body {merchantVpa: 'aa@aa', amountPaise: 100, category: 'ONLINE_COURSE', note: 'Test note'}` | none | 403 — when !roles.includes(user.role) — "You are not authorised to perform this action" FORBIDDEN | src/lib/errors.js:17 (guard requireRole('student'), registered src/app.js:44) | passed: the case executor sent it as role institution_admin (requireRole('institution_admin')): 403 — as expected (status 403, code FORBIDDEN, message) |
| 3 | an authenticated caller whose account record is deleted (AT5_AUTH_HEADERS_STATE_DELETED) | `POST /api/student/grants/<grantId>/payments; body {merchantVpa: 'aa@aa', amountPaise: 100, category: 'ONLINE_COURSE', note: 'Test note'}` | the caller's own account record = deleted — credential AT5_AUTH_HEADERS_STATE_DELETED (until such an identity exists the case is not testable as that state) | 403 — when !record — "You are not authorised to perform this action" FORBIDDEN | src/lib/errors.js:17 | passed: the case executor sent it as a caller whose account record deleted: 403 — as expected (status 403, code FORBIDDEN, message) |
| 4 | STUDENT (role student (requireRole('student'))) | `POST /api/student/grants/<grantId>/payments; body {merchantVpa: 'aa@aa', amountPaise: 100, category: 'ONLINE_COURSE', note: 'Test note'}` | preconditions (every error above false): the caller's account record ≠ deleted; a Grant exists and matches (grant.studentId === actor.studentId) — made by the run first (through the app's own operations when one creates it, else in the run's own database); a Institution exists (made the same way); the request is sent as JSON (Content-Type: application/json; an empty object {} when it carries no field) | 201 — body {transaction{id, grantId, status, merchant, amountPaise, category, note or null, decision{outcome, summary, reasons, risk or null, riskUnavailableReason or null, consentVersion, decidedAt, decisionHash, ledgerTxId}, review{outcome, note, reviewedAt, reviewedBy ("TruSpend (automatic)" when txn.review.reviewerUserId === 'system', else txn.review.reviewerUserId when audience === 'institution', else "Grants office"), ledgerTxId} or null (null when not (txn.review)), payment or null, createdAt, updatedAt, student{id, name} (absent when not (audience === 'institution' && student))}, grant{id, programName, programRef, status, statusReason or null, institution{id, name, shortName}, sponsorName, amountPaise, utilisedPaise, heldPaise, availablePaise, validFrom, validUntil, daysRemaining, consentVersion, policyHash, policy, eligibility{verifiedAt, issuerDid, disclosedClaims, checks, identity{method, provider, verifiedAt, resultHash} or null (null when not (grant.eligibility.identity))} or null (null when not (grant.eligibility)), studentConsent or null, beneficiaryRef, ledger, createdAt, updatedAt, student{id, name, programme, yearOfStudy} (absent when not (student))}} | src/routes/student.js:136 | passed: the case executor sent it as the run's default session: 201 — as expected (status 201, 2 field(s), 4 planned value(s) matched (amountPaise, category, grantId, note)) |
