# PUT /api/institution/grants/{grantId}/policy

_Generated from the code by TruCopilot — not verified by the owner._

Route registered at `src/routes/institution.js:116`; handler `inline handler (src/routes/institution.js)` in `src/routes/institution.js` lines 116-121.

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
| 400 | when `!result.success` | "Request validation failed" BAD_REQUEST, with details [{path, message}] | src/routes/middleware.js:56 (via the helper at src/lib/errors.js:15) | via parse → badRequest |
| 400 | when `!result.success` | "Request validation failed" BAD_REQUEST, with details [{path, message}] | src/routes/middleware.js:56 (via the helper at src/lib/errors.js:15) | via parse → badRequest |
| 200 | always | — | src/routes/institution.js:120 | handler |
| 400 | when the request body is not valid JSON | "Request body is not valid JSON" BAD_REQUEST, body {error{code, message}} | src/routes/middleware.js:93 | error handler errorHandler |
| 413 | when the request body is larger than the body parser's limit | "Request body is too large" PAYLOAD_TOO_LARGE, body {error{code, message}} | src/routes/middleware.js:97 | error handler errorHandler |
| 415 | when the request body's content encoding is not supported | "Send the request body as uncompressed UTF-8 JSON" UNSUPPORTED_MEDIA_TYPE, body {error{code, message}} | src/routes/middleware.js:101 | error handler errorHandler |
| 500 | when any other error — an exception no check above answers | "Something went wrong. Please try again." INTERNAL, body {error{code, message}} | src/routes/middleware.js:105 | error handler errorHandler |

A thrown error (message / code above) is answered as {error{code, message, details (only when the error carries one — absent otherwise)}} — errorHandler (src/routes/middleware.js:84).

## Request fields

| Field | In | Required | Type / values | Read at |
|---|---|---|---|---|
| `grantId` | params | yes (path parameter) | — | src/routes/institution.js:119 |
| `rules` | body | yes — 400 when `the validator requires it` (validator); checked — 400 when `rules.maxTransactionPaise > grant.amountPaise` (src/lib/errors.js:15) | object | src/routes/institution.js:118 |

## Response fields

- 200: body {grant{id, programName, programRef, status: "PENDING_ELIGIBILITY" or "ACTIVE" or "SUSPENDED", statusReason or null, institution{id, name, shortName}, sponsorName, amountPaise, utilisedPaise, heldPaise, availablePaise, validFrom, validUntil, daysRemaining, consentVersion, policyHash, policy{…every field of the request's rules, eligibility{credentialType: "StudentEligibilityCredential", trustedIssuerDids, requiredClaims{enrolmentStatus: "ACTIVE", learningGrantEligible: true}, optionalClaims: ["programme"]}}, eligibility{verifiedAt, issuerDid, disclosedClaims, checks, identity{method: "AADHAAR_OVSE" or null, provider, verifiedAt, resultHash} or null (null when not (grant.eligibility.identity))} or null (null when not (grant.eligibility)), studentConsent or null, beneficiaryRef, ledger, createdAt, updatedAt, student{id, name, programme, yearOfStudy} (absent when not (student))}}

## Test cases

| # | Role | Input (synthetic) | Setup (create first) | Expected | Source | After the run |
|---|---|---|---|---|---|---|
| 1 | anonymous (no credential) | `PUT /api/institution/grants/<grantId>/policy; body {rules: {'permittedCategories': ['ONLINE_COURSE'], 'maxTransactionPaise': 100, 'approvalThresholdPaise': None, 'categoryLimitsPaise': {}, 'approvalRequiredCategories': [], 'merchantRule': 'VERIFIED_ONLY', 'blockedMerchantIds': [], 'maxTransactionsPe` | an Authorization value the guard rejects so that '!user' holds (malformed, expired, signed by another key or missing the claim it reads) | 401 — when !user — "Authentication required" UNAUTHORISED | src/lib/errors.js:16 (guard requireRole('institution_admin'), registered src/app.js:45) | passed: the case executor sent it as anonymous (no credential): 401 — as expected (status 401, code UNAUTHORISED, message) |
| 2 | authenticated, without role institution_admin | `PUT /api/institution/grants/<grantId>/policy; body {rules: {'permittedCategories': ['ONLINE_COURSE'], 'maxTransactionPaise': 100, 'approvalThresholdPaise': None, 'categoryLimitsPaise': {}, 'approvalRequiredCategories': [], 'merchantRule': 'VERIFIED_ONLY', 'blockedMerchantIds': [], 'maxTransactionsPe` | none | 403 — when !roles.includes(user.role) — "You are not authorised to perform this action" FORBIDDEN | src/lib/errors.js:17 (guard requireRole('institution_admin'), registered src/app.js:45) | passed: the case executor sent it as role student (requireRole('student')): 403 — as expected (status 403, code FORBIDDEN, message) |
| 3 | INSTITUTION_ADMIN (role institution_admin (requireRole('institution_admin'))) | `PUT /api/institution/grants/<grantId>/policy; without rules` | none | 400 — when !result.success — "Request validation failed" BAD_REQUEST, with details [{path, message}] | src/lib/errors.js:15 | passed: the case executor sent it as role institution_admin (requireRole('institution_admin')): 400 — as expected (status 400, code BAD_REQUEST, message) |
| 4 | INSTITUTION_ADMIN (role institution_admin (requireRole('institution_admin'))) | `PUT /api/institution/grants/<grantId>/policy; body {rules: {'permittedCategories': ['ONLINE_COURSE'], 'maxTransactionPaise': 100, 'approvalThresholdPaise': None, 'categoryLimitsPaise': {}, 'approvalRequiredCategories': [], 'merchantRule': 'VERIFIED_ONLY', 'blockedMerchantIds': [], 'maxTransactionsPe` | preconditions (every error above false): a Grant exists and matches (grant.institutionId === actor.institutionId) — made by the run first (through the app's own operations when one creates it, else in the run's own database); Grant.status ≠ CLOSED; a Institution exists (made the same way); Grant.policyHash ≠ hash; the request is sent as JSON (Content-Type: application/json; an empty object {} when it carries no field) | 200 — body {grant{id, programName, programRef, status: "PENDING_ELIGIBILITY" or "ACTIVE" or "SUSPENDED", statusReason or null, institution{id, name, shortName}, sponsorName, amountPaise, utilisedPaise, heldPaise, availablePaise, validFrom, validUntil, daysRemaining, consentVersion, policyHash, policy{…every field of the request's rules, eligibility{credentialType: "StudentEligibilityCredential", trustedIssuerDids, requiredClaims{enrolmentStatus: "ACTIVE", learningGrantEligible: true}, optionalClaims: ["programme"]}}, eligibility{verifiedAt, issuerDid, disclosedClaims, checks, identity{method: "AADHAAR_OVSE" or null, provider, verifiedAt, resultHash} or null (null when not (grant.eligibility.identity))} or null (null when not (grant.eligibility)), studentConsent or null, beneficiaryRef, ledger, createdAt, updatedAt, student{id, name, programme, yearOfStudy} (absent when not (student))}} | src/routes/institution.js:120 | passed: the case executor sent it as role institution_admin (requireRole('institution_admin')): 200 — as expected (status 200, 1 field(s), 3 value(s), 1 planned value(s) matched (grantId)) |
