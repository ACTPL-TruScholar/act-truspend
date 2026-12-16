# GET /api/meta

_Generated from the code by TruCopilot — not verified by the owner._

Route registered at `src/routes/public.js:38`; handler `inline handler (src/routes/public.js)` in `src/routes/public.js` lines 38-47.

## Who may call it

- role student, institution_admin, auditor only (requireRole(…))
- test identity: STUDENT_INSTITUTION_ADMI — role student, institution_admin, auditor (requireRole(…)) (credentials in `AT5_AUTH_HEADERS_STUDENT_INSTITUTION_ADMI`)

## Guards, in the order they run

| # | Guard | Kind | Registered | Defined | Answers |
|---|---|---|---|---|---|
| 1 | `requireRole(…)` | authenticates | src/routes/public.js:38 | src/routes/middleware.js:27-34 | 401 when `!user` (src/routes/middleware.js:30 (via the helper at src/lib/errors.js:16)) |
| 2 | `requireRole(…)` | role student, institution_admin, auditor | src/routes/public.js:38 | src/routes/middleware.js:27-34 | 403 when `!roles.includes(user.role)` (src/routes/middleware.js:31 (via the helper at src/lib/errors.js:17)) |

## Responses

| Status | When | Message / code | Where | From |
|---|---|---|---|---|
| 200 | always | — | src/routes/public.js:39 | handler |
| 400 | when the request body is not valid JSON | "Request body is not valid JSON" BAD_REQUEST, body {error{code, message}} | src/routes/middleware.js:93 | error handler errorHandler |
| 413 | when the request body is larger than the body parser's limit | "Request body is too large" PAYLOAD_TOO_LARGE, body {error{code, message}} | src/routes/middleware.js:97 | error handler errorHandler |
| 415 | when the request body's content encoding is not supported | "Send the request body as uncompressed UTF-8 JSON" UNSUPPORTED_MEDIA_TYPE, body {error{code, message}} | src/routes/middleware.js:101 | error handler errorHandler |
| 500 | when any other error — an exception no check above answers | "Something went wrong. Please try again." INTERNAL, body {error{code, message}} | src/routes/middleware.js:105 | error handler errorHandler |

A thrown error (message / code above) is answered as {error{code, message, details (only when the error carries one — absent otherwise)}} — errorHandler (src/routes/middleware.js:84).

## Request fields

- none read by the handler

## Response fields

- 200: body {categories[{code: "ONLINE_COURSE", label: "Online courses"}, {code: "CERTIFICATION", label: "Certification fees"}, {code: "EXAM_FEE", label: "Examination fees"}, {code: "BOOKS", label: "Books and study material"}, {code: "LEARNING_RESOURCES", label: "Learning resources"}], categoryLabels{ONLINE_COURSE: "Online courses", CERTIFICATION: "Certification fees", EXAM_FEE: "Examination fees", BOOKS: "Books and study material", LEARNING_RESOURCES: "Learning resources", ELECTRONICS: "Electronics", FOOD_DINING: "Food and dining", GAMING_BETTING: "Gaming and betting", APPAREL: "Apparel", TRAVEL: "Travel", OTHER: "Other"}, defaultRules{permittedCategories["ONLINE_COURSE", "CERTIFICATION", "EXAM_FEE", "BOOKS", "LEARNING_RESOURCES"], maxTransactionPaise: 500000, approvalThresholdPaise: 300000, categoryLimitsPaise{BOOKS: 300000}, approvalRequiredCategories: ["LEARNING_RESOURCES"], merchantRule: "REVIEW_UNVERIFIED", blockedMerchantIds: [], maxTransactionsPerDay: 5, riskApprovalThreshold: 30, riskFlagThreshold: 60}, ledger{mode: "local", network: "DRUNIX local simulator"}, paymentRail: "UPI (simulated PSP)", demoResetEnabled}

## Test cases

| # | Role | Input (synthetic) | Setup (create first) | Expected | Source | After the run |
|---|---|---|---|---|---|---|
| 1 | anonymous (no credential) | `GET /api/meta; no credential` | an Authorization value the guard rejects so that '!user' holds (malformed, expired, signed by another key or missing the claim it reads) | 401 — when !user — "Authentication required" UNAUTHORISED | src/lib/errors.js:16 (guard requireRole(…), registered src/routes/public.js:38) | passed: the case executor sent it as anonymous (no credential): 401 — as expected (status 401, code UNAUTHORISED, message) |
| 2 | authenticated, without role student, institution_admin, auditor | `GET /api/meta` | none | 403 — when !roles.includes(user.role) — "You are not authorised to perform this action" FORBIDDEN | src/lib/errors.js:17 (guard requireRole(…), registered src/routes/public.js:38) | not run — case executor: identity not provisioned: no usable caller of that population without the role |
| 3 | STUDENT_INSTITUTION_ADMI (role student, institution_admin, auditor (requireRole(…))) | `GET /api/meta` | none | 200 — body {categories[{code: "ONLINE_COURSE", label: "Online courses"}, {code: "CERTIFICATION", label: "Certification fees"}, {code: "EXAM_FEE", label: "Examination fees"}, {code: "BOOKS", label: "Books and study material"}, {code: "LEARNING_RESOURCES", label: "Learning resources"}], categoryLabels{ONLINE_COURSE: "Online courses", CERTIFICATION: "Certification fees", EXAM_FEE: "Examination fees", BOOKS: "Books and study material", LEARNING_RESOURCES: "Learning resources", ELECTRONICS: "Electronics", FOOD_DINING: "Food and dining", GAMING_BETTING: "Gaming and betting", APPAREL: "Apparel", TRAVEL: "Travel", OTHER: "Other"}, defaultRules{permittedCategories["ONLINE_COURSE", "CERTIFICATION", "EXAM_FEE", "BOOKS", "LEARNING_RESOURCES"], maxTransactionPaise: 500000, approvalThresholdPaise: 300000, categoryLimitsPaise{BOOKS: 300000}, approvalRequiredCategories: ["LEARNING_RESOURCES"], merchantRule: "REVIEW_UNVERIFIED", blockedMerchantIds: [], maxTransactionsPerDay: 5, riskApprovalThreshold: 30, riskFlagThreshold: 60}, ledger{mode: "local", network: "DRUNIX local simulator"}, paymentRail: "UPI (simulated PSP)", demoResetEnabled} | src/routes/public.js:39 | passed: the case executor sent it as the run's default session: 200 — as expected (status 200, 6 field(s), 21 value(s), list(s) with items: categories (5)) |
