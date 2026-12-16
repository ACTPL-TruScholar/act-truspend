# POST /api/institution/students

_Generated from the code by TruCopilot — not verified by the owner._

Route registered at `src/routes/institution.js:76`; handler `inline handler (src/routes/institution.js)` in `src/routes/institution.js` lines 76-78.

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
| 400 | when `input.dateOfBirth >= today` | "Date of birth must be in the past" BAD_REQUEST | src/services/students.js:38 (via the helper at src/lib/errors.js:15) | via ctx.students.create → badRequest |
| 201 | always | — | src/routes/institution.js:77 | handler |
| 400 | when the request body is not valid JSON | "Request body is not valid JSON" BAD_REQUEST, body {error{code, message}} | src/routes/middleware.js:93 | error handler errorHandler |
| 413 | when the request body is larger than the body parser's limit | "Request body is too large" PAYLOAD_TOO_LARGE, body {error{code, message}} | src/routes/middleware.js:97 | error handler errorHandler |
| 415 | when the request body's content encoding is not supported | "Send the request body as uncompressed UTF-8 JSON" UNSUPPORTED_MEDIA_TYPE, body {error{code, message}} | src/routes/middleware.js:101 | error handler errorHandler |
| 500 | when any other error — an exception no check above answers | "Something went wrong. Please try again." INTERNAL, body {error{code, message}} | src/routes/middleware.js:105 | error handler errorHandler |

A thrown error (message / code above) is answered as {error{code, message, details (only when the error carries one — absent otherwise)}} — errorHandler (src/routes/middleware.js:84).

## Request fields

| Field | In | Required | Type / values | Read at |
|---|---|---|---|---|
| `studentId` | body | yes — 400 when `the validator requires it` (validator) | string | src/routes/institution.js:77 |
| `givenName` | body | yes — 400 when `the validator requires it` (validator) | string | src/routes/institution.js:77 |
| `familyName` | body | yes — 400 when `the validator requires it` (validator) | string | src/routes/institution.js:77 |
| `email` | body | yes — 400 when `the validator requires it` (validator) | string | src/routes/institution.js:77 |
| `dateOfBirth` | body | yes — 400 when `the validator requires it` (validator) | string | src/routes/institution.js:77 |
| `phone` | body | no | string | src/routes/institution.js:77 |
| `programme` | body | yes — 400 when `the validator requires it` (validator) | string | src/routes/institution.js:77 |
| `department` | body | no | string | src/routes/institution.js:77 |
| `yearOfStudy` | body | yes — 400 when `the validator requires it` (validator) | integer | src/routes/institution.js:77 |
| `enrolmentFrom` | body | yes — 400 when `the validator requires it` (validator) | string | src/routes/institution.js:77 |
| `enrolmentUntil` | body | yes — 400 when `the validator requires it` (validator) | string | src/routes/institution.js:77 |
| `enrolmentStatus` | body | yes — 400 when `the validator requires it` (validator) | string (one of: ACTIVE, SUSPENDED, GRADUATED) | src/routes/institution.js:77 |
| `learningGrantEligible` | body | yes — 400 when `the validator requires it` (validator) | boolean | src/routes/institution.js:77 |
| `scholarshipCategory` | body | yes — 400 when `the validator requires it` (validator) | string (one of: General, Merit, Merit-cum-means, Need-based, Research fellowship) | src/routes/institution.js:77 |
| `username` | body | yes — 400 when `the validator requires it` (validator) | string | src/routes/institution.js:77 |
| `password` | body | yes — 400 when `the validator requires it` (validator) | string | src/routes/institution.js:77 |

## Response fields

- 201: body {student (the Student document), credential (the IssuedCredential document), login{username}} — values set by the code: credential.format: "bbs-2023", credential.status: "ACTIVE" — where the Student document: department, phone, enrolmentFrom, enrolmentUntil absent when not set; the IssuedCredential document: revokedAt, revocationReason absent when not set

## Test cases

| # | Role | Input (synthetic) | Setup (create first) | Expected | Source | After the run |
|---|---|---|---|---|---|---|
| 1 | anonymous (no credential) | `POST /api/institution/students; body {studentId: <id>, givenName: 'Test given name', familyName: 'Test family name', email: 'user@example.com', dateOfBirth: '1990-01-15', phone: '2099-01-15', programme: 'Test programme', department: 'Test department', yearOfStudy: 1, enrolmentFrom: '2099-01-15', enr` | an Authorization value the guard rejects so that '!user' holds (malformed, expired, signed by another key or missing the claim it reads) | 401 — when !user — "Authentication required" UNAUTHORISED | src/lib/errors.js:16 (guard requireRole('institution_admin'), registered src/app.js:45) | passed: the case executor sent it as anonymous (no credential): 401 — as expected (status 401, code UNAUTHORISED, message) |
| 2 | authenticated, without role institution_admin | `POST /api/institution/students; body {studentId: <id>, givenName: 'Test given name', familyName: 'Test family name', email: 'user@example.com', dateOfBirth: '1990-01-15', phone: '2099-01-15', programme: 'Test programme', department: 'Test department', yearOfStudy: 1, enrolmentFrom: '2099-01-15', enr` | none | 403 — when !roles.includes(user.role) — "You are not authorised to perform this action" FORBIDDEN | src/lib/errors.js:17 (guard requireRole('institution_admin'), registered src/app.js:45) | passed: the case executor sent it as role student (requireRole('student')): 403 — as expected (status 403, code FORBIDDEN, message) |
| 3 | INSTITUTION_ADMIN (role institution_admin (requireRole('institution_admin'))) | `POST /api/institution/students; body {studentId: <id>, givenName: 'Test given name', familyName: 'Test family name', email: 'user@example.com', dateOfBirth: '1990-01-15', phone: '2099-01-15', programme: 'Test programme', department: 'Test department', yearOfStudy: 1, enrolmentFrom: '2099-01-15', enr` | none | 400 — when input.dateOfBirth >= today — "Date of birth must be in the past" BAD_REQUEST | src/lib/errors.js:15 | passed: the case executor sent it as role institution_admin (requireRole('institution_admin')): 400 — as expected (status 400, code BAD_REQUEST, message) |
| 4 | INSTITUTION_ADMIN (role institution_admin (requireRole('institution_admin'))) | `POST /api/institution/students; body {studentId: <id>, givenName: 'Test given name', familyName: 'Test family name', email: 'user@example.com', dateOfBirth: '1990-01-15', phone: '2099-01-15', programme: 'Test programme', department: 'Test department', yearOfStudy: 1, enrolmentFrom: '2099-01-15', enr` | preconditions (every error above false): Student.enrolmentUntil > now; a IssuedCredential exists — made by the run first (through the app's own operations when one creates it, else in the run's own database); no record with that unique key yet; the request is sent as JSON (Content-Type: application/json; an empty object {} when it carries no field) | 201 — body {student (the Student document), credential (the IssuedCredential document), login{username}} — values set by the code: credential.format: "bbs-2023", credential.status: "ACTIVE" — where the Student document: department, phone, enrolmentFrom, enrolmentUntil absent when not set; the IssuedCredential document: revokedAt, revocationReason absent when not set | src/routes/institution.js:77 | failed: the case executor sent it as role institution_admin (requireRole('institution_admin')): 409 — FAIL: expected 201; got status 409 — response: {"error": {"code": "CONFLICT", "message": "This student ID is already registered"}} |
