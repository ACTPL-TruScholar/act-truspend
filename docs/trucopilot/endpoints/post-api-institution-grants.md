# POST /api/institution/grants

_Generated from the code by TruCopilot — not verified by the owner._

Route registered at `src/routes/institution.js:110`; handler `inline handler (src/routes/institution.js)` in `src/routes/institution.js` lines 110-114.

## Who may call it

- role institution_admin only (requireRole('institution_admin')). conditions: via currentUser → unauthorised: 401 when !user
- test identity: INSTITUTION_ADMIN — role institution_admin (requireRole('institution_admin')) (credentials in `AT5_AUTH_HEADERS_INSTITUTION_ADMIN`) — provisioned in this run (a seeded synthetic user and the app's own session token, signed with the run's generated secret)

## Guards, in the order they run

| # | Guard | Kind | Registered | Defined | Answers |
|---|---|---|---|---|---|
| 1 | `requireRole('institution_admin')` | authenticates | src/app.js:45 | src/routes/middleware.js:27-34 | 401 when `!user` (src/routes/middleware.js:30 (via the helper at src/lib/errors.js:16)) |
| 2 | `requireRole('institution_admin')` | role institution_admin | src/app.js:45 | src/routes/middleware.js:27-34 | 403 when `!roles.includes(user.role)` (src/routes/middleware.js:31 (via the helper at src/lib/errors.js:17)) |
| 3 | `via currentUser → unauthorised` | condition | the handler | src/lib/errors.js:16 | 401 when `!user` (src/routes/middleware.js:30 (via the helper at src/lib/errors.js:16)) |

## Responses

| Status | When | Message / code | Where | From |
|---|---|---|---|---|
| 401 | when `!user` | "Authentication required" UNAUTHORISED | src/routes/middleware.js:30 (via the helper at src/lib/errors.js:16) | middleware requireRole('institution_admin') |
| 400 | when `input.rules.maxTransactionPaise > input.amountPaise` | "Per-transaction limit cannot exceed the grant amount" BAD_REQUEST | src/services/grants.js:75 (via the helper at src/lib/errors.js:15) | via ctx.grants.createGrant → badRequest |
| 201 | always | — | src/routes/institution.js:113 | handler |
| 400 | when the request body is not valid JSON | "Request body is not valid JSON" BAD_REQUEST, body {error{code, message}} | src/routes/middleware.js:93 | error handler errorHandler |
| 413 | when the request body is larger than the body parser's limit | "Request body is too large" PAYLOAD_TOO_LARGE, body {error{code, message}} | src/routes/middleware.js:97 | error handler errorHandler |
| 415 | when the request body's content encoding is not supported | "Send the request body as uncompressed UTF-8 JSON" UNSUPPORTED_MEDIA_TYPE, body {error{code, message}} | src/routes/middleware.js:101 | error handler errorHandler |
| 500 | when any other error — an exception no check above answers | "Something went wrong. Please try again." INTERNAL, body {error{code, message}} | src/routes/middleware.js:105 | error handler errorHandler |

A thrown error (message / code above) is answered as {error{code, message, details (only when the error carries one — absent otherwise)}} — errorHandler (src/routes/middleware.js:84).

## Request fields

| Field | In | Required | Type / values | Read at |
|---|---|---|---|---|
| `studentId` | body | yes — 400 when `the validator requires it` (validator) | string | src/routes/institution.js:112 |
| `programName` | body | yes — 400 when `the validator requires it` (validator) | string | src/routes/institution.js:112 |
| `amountPaise` | body | yes — 400 when `the validator requires it` (validator) | integer | src/routes/institution.js:112 |
| `validityMonths` | body | yes — 400 when `the validator requires it` (validator) | integer | src/routes/institution.js:112 |
| `rules` | body | yes — 400 when `the validator requires it` (validator) | object | src/routes/institution.js:112 |

## Response fields

- 201: body {grant{id, programName, programRef, status: "PENDING_ELIGIBILITY", statusReason: null, institution{id, name, shortName}, sponsorName, amountPaise, utilisedPaise: 0, heldPaise: 0, availablePaise, validFrom, validUntil, daysRemaining, consentVersion: 1, policyHash, policy{…rules, eligibility{credentialType: "StudentEligibilityCredential", trustedIssuerDids, requiredClaims{enrolmentStatus: "ACTIVE", learningGrantEligible: true}, optionalClaims: ["programme"]}}, eligibility: null, studentConsent: null, beneficiaryRef, ledger{createdTxId}, createdAt, updatedAt, student{id, name, programme, yearOfStudy} (absent when not (student))}}

## Test cases

| # | Role | Input (synthetic) | Setup (create first) | Expected | Source | After the run |
|---|---|---|---|---|---|---|
| 1 | anonymous (no credential) | `POST /api/institution/grants; body {studentId: <id>, programName: 'Test program name', amountPaise: 10000, validityMonths: 1, rules: {'permittedCategories': ['ONLINE_COURSE'], 'maxTransactionPaise': 100, 'approvalThresholdPaise': None, 'categoryLimitsPaise': {}, 'approvalRequiredCategories': [], 'me` | an Authorization value the guard rejects so that '!user' holds (malformed, expired, signed by another key or missing the claim it reads) | 401 — when !user — "Authentication required" UNAUTHORISED | src/lib/errors.js:16 (guard requireRole('institution_admin'), registered src/app.js:45) | passed: the case executor sent it as anonymous (no credential): 401 — as expected (status 401, code UNAUTHORISED, message) |
| 2 | authenticated, without role institution_admin | `POST /api/institution/grants; body {studentId: <id>, programName: 'Test program name', amountPaise: 10000, validityMonths: 1, rules: {'permittedCategories': ['ONLINE_COURSE'], 'maxTransactionPaise': 100, 'approvalThresholdPaise': None, 'categoryLimitsPaise': {}, 'approvalRequiredCategories': [], 'me` | none | 403 — when !roles.includes(user.role) — "You are not authorised to perform this action" FORBIDDEN | src/lib/errors.js:17 (guard requireRole('institution_admin'), registered src/app.js:45) | passed: the case executor sent it as role student (requireRole('student')): 403 — as expected (status 403, code FORBIDDEN, message) |
| 3 | INSTITUTION_ADMIN (role institution_admin (requireRole('institution_admin'))) | `POST /api/institution/grants; body {studentId: <id>, programName: 'Test program name', amountPaise: 10000, validityMonths: 1, rules: {'permittedCategories': ['ONLINE_COURSE'], 'maxTransactionPaise': 100, 'approvalThresholdPaise': None, 'categoryLimitsPaise': {}, 'approvalRequiredCategories': [], 'me` | none | 400 — when input.rules.maxTransactionPaise > input.amountPaise — "Per-transaction limit cannot exceed the grant amount" BAD_REQUEST | src/lib/errors.js:15 | passed: the case executor sent it as role institution_admin (requireRole('institution_admin')): 400 — as expected (status 400, code BAD_REQUEST, message) |
| 4 | INSTITUTION_ADMIN (role institution_admin (requireRole('institution_admin'))) | `POST /api/institution/grants; body {studentId: <id>, programName: 'Test program name', amountPaise: 10000, validityMonths: 1, rules: {'permittedCategories': ['ONLINE_COURSE'], 'maxTransactionPaise': 100, 'approvalThresholdPaise': None, 'categoryLimitsPaise': {}, 'approvalRequiredCategories': [], 'me` | preconditions (every error above false): a Institution exists — made by the run first (through the app's own operations when one creates it, else in the run's own database); a Student exists and matches (student.institutionId === institution.id) (made the same way); no conflicting Grant; the request is sent as JSON (Content-Type: application/json; an empty object {} when it carries no field) | 201 — body {grant{id, programName, programRef, status: "PENDING_ELIGIBILITY", statusReason: null, institution{id, name, shortName}, sponsorName, amountPaise, utilisedPaise: 0, heldPaise: 0, availablePaise, validFrom, validUntil, daysRemaining, consentVersion: 1, policyHash, policy{…rules, eligibility{credentialType: "StudentEligibilityCredential", trustedIssuerDids, requiredClaims{enrolmentStatus: "ACTIVE", learningGrantEligible: true}, optionalClaims: ["programme"]}}, eligibility: null, studentConsent: null, beneficiaryRef, ledger{createdTxId}, createdAt, updatedAt, student{id, name, programme, yearOfStudy} (absent when not (student))}} | src/routes/institution.js:113 | passed: the case executor sent it as role institution_admin (requireRole('institution_admin')): 201 — as expected (status 201, 1 field(s), 10 value(s), 2 planned value(s) matched (amountPaise, programName)) |
