# Interfaces

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `fe7847e7-d7c1-4264-94d9-f1eb3cf8f1fd` on 18-12-2026. Status: Proposed._

## GET /api/audit/blocks

- **Module:** audit
- **Access:** role auditor, institution_admin only (requireRole(…)) — `src/app.js:46`, `src/lib/errors.js:16`, `src/app.js:46`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `limit` | query | number | no | integer, min 1, max 200, coerced from string, optional | `src/routes/audit.js:42` |

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/audit.js:43` |
| 200 | limit (if provided) validates successfully; handler returns JSON with blocks list | `src/routes/audit.js:42-43` |
| 400 | 400 when !result.success | `src/lib/errors.js:15` |
| 401 | 401 when !user | `src/lib/errors.js:16` |
| 403 | 403 when !roles.includes(user.role) | `src/lib/errors.js:17` |

## GET /api/audit/events

- **Module:** audit
- **Access:** role auditor, institution_admin only (requireRole(…)). conditions: via scopeOf → currentUser → unauthorised: 401 when !user — `src/app.js:46`, `src/lib/errors.js:16`, `src/app.js:46`

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/audit.js:38` |
| 200 | filter parses successfully and events are fetched and returned as JSON | `src/routes/audit.js:36-39` |
| 400 | 400 when !result.success | `src/lib/errors.js:15` |
| 400 | query parameters fail eventQuery schema validation in parse() | `src/routes/middleware.js:53-62`, `src/lib/errors.js:15` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | res.locals.user is not set when currentUser(res) is called inside scopeOf | `src/routes/middleware.js:36-40`, `src/lib/errors.js:16` |
| 403 | 403 when !roles.includes(user.role) | `src/lib/errors.js:17` |

## GET /api/audit/grants/{grantId}

- **Module:** audit
- **Access:** role auditor, institution_admin only (requireRole(…)). conditions: via scopeOf → currentUser → unauthorised: 401 when !user — `src/app.js:46`, `src/lib/errors.js:16`, `src/app.js:46`

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/audit.js:55` |
| 200 | grant found, scope matches institutionId, and all ledger queries succeed; res.json returns the grantLedger result | `src/routes/audit.js:54-56` |
| 400 | 400 when !result.success | `src/lib/errors.js:15` |
| 400 | grantId path param fails schema parse via parse(idParam, req.params.grantId) | `src/routes/middleware.js:53-60` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | currentUser(res) finds no res.locals.user when computing scopeOf | `src/routes/middleware.js:36-39` |
| 403 | 403 when !roles.includes(user.role) | `src/lib/errors.js:17` |
| 404 | 404 when !grant // !scope.institutionIds.includes(grant.institutionId) | `src/lib/errors.js:18` |
| 404 | grant does not exist in store, or grant.institutionId is not included in scope.institutionIds | `src/services/audit.js:152-153` |

## GET /api/audit/integrity

- **Module:** audit
- **Access:** role auditor, institution_admin only (requireRole(…)) — `src/app.js:46`, `src/lib/errors.js:16`, `src/app.js:46`

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/audit.js:47` |
| 200 | integrity check completes and JSON result (fabric or local ledger) is returned | `src/routes/audit.js:46-48` |
| 401 | 401 when !user | `src/lib/errors.js:16` |
| 403 | 403 when !roles.includes(user.role) | `src/lib/errors.js:17` |

## GET /api/audit/summary

- **Module:** audit
- **Access:** role auditor, institution_admin only (requireRole(…)). conditions: via scopeOf → currentUser → unauthorised: 401 when !user — `src/app.js:46`, `src/lib/errors.js:16`, `src/app.js:46`

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/audit.js:29` |
| 200 | scopeOf resolves, institutions and summary are fetched successfully, and res.json() returns the payload | `src/routes/audit.js:29-33`, `src/app.js:64` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 403 | 403 when !roles.includes(user.role) | `src/lib/errors.js:17` |
| 403 | requireRole('auditor','institution_admin') mount-level guard rejects users without the required role (default forbidden message from errors.js, not directly shown invoked in this bundle's snippet lines) | `src/app.js:46` |

## GET /api/audit/transactions/{txnRef}/verify

- **Module:** audit
- **Access:** role auditor, institution_admin only (requireRole(…)). conditions: via scopeOf → currentUser → unauthorised: 401 when !user — `src/app.js:46`, `src/lib/errors.js:16`, `src/app.js:46`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `txnRef` | path | unknown (validated via idParam schema) | yes | — | `src/routes/audit.js:51`, `src/routes/middleware.js:53-61` |

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/audit.js:51` |
| 200 | handler completes successfully and res.json sends the verification result | `src/routes/audit.js:50-52`, `src/services/audit.js:140-147` |
| 400 | 400 when !result.success | `src/lib/errors.js:15` |
| 400 | parse(idParam, req.params.txnRef) fails schema.safeParse validation | `src/routes/middleware.js:53-60`, `src/lib/errors.js:15` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | currentUser(res) finds no res.locals.user (used inside scopeOf) | `src/routes/middleware.js:36-39` |
| 403 | 403 when !roles.includes(user.role) | `src/lib/errors.js:17` |
| 404 | 404 when !txn // !scope.institutionIds.includes(txn.institutionId) | `src/lib/errors.js:18` |
| 404 | txn does not exist in store, or txn.institutionId is not in scope.institutionIds | `src/services/audit.js:87-88`, `src/lib/errors.js:18` |

## GET /api/auth/me

- **Module:** auth
- **Access:** TBD (OQ-113)

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/auth.js:46` |
| 200 | res.locals.user exists; handler returns JSON of publicUser(currentUser(res)) | `src/routes/auth.js:45-47`, `src/routes/auth.js:6-14` |
| 401 | 401 when !user | `src/lib/errors.js:16` |
| 401 | res.locals.user is falsy when currentUser(res) is called, causing unauthorised() to be thrown | `src/routes/middleware.js:36-40`, `src/lib/errors.js:16` |

## GET /api/health

- **Module:** health
- **Access:** TBD (OQ-115)

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/public.js:19` |

## GET /api/institution/credentials

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via institutionOf → currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/institution.js:166` |
| 200 | institution resolved successfully and credentials query completed; JSON response returned | `src/routes/institution.js:166-171` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | res.locals.user is not set when currentUser(res) is called inside institutionOf | `src/routes/middleware.js:37-38` |
| 403 | 403 when !roles.includes(user.role) | `src/lib/errors.js:17` |
| 404 | 404 when !institution | `src/lib/errors.js:18` |
| 404 | ctx.grants.institution(institutionId) finds no institution matching the current user's institutionId | `src/services/grants.js:36-37` |

## GET /api/institution/grants

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via institutionOf → currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/institution.js:85` |
| 200 | institution resolved, grants listed and mapped successfully; response sent via res.json | `src/routes/institution.js:80-86` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | currentUser(res) finds no res.locals.user, thrown inside institutionOf | `src/routes/middleware.js:36-40`, `src/lib/errors.js:16` |
| 403 | 403 when !roles.includes(user.role) | `src/lib/errors.js:17` |
| 404 | 404 when !institution | `src/lib/errors.js:18` |
| 404 | institution() finds no institution matching currentUser's institutionId | `src/services/grants.js:35-39`, `src/lib/errors.js:18` |

## GET /api/institution/grants/{grantId}

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `grantId` | path | unknown (validated by idParam schema) | yes | — | `src/routes/institution.js:90` |

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/institution.js:97` |
| 200 | All lookups succeed; grant, institution, transactions and consent versions are serialized and returned | `src/routes/institution.js:97-107` |
| 400 | 400 when !result.success | `src/lib/errors.js:15` |
| 400 | parse(idParam, req.params.grantId) fails schema validation on grantId | `src/routes/middleware.js:53-62`, `src/lib/errors.js:15` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | currentUser(res) finds no user on res.locals.user | `src/routes/middleware.js:36-40`, `src/lib/errors.js:16` |
| 403 | 403 when !roles.includes(user.role) | `src/lib/errors.js:17` |
| 404 | 404 when !grant // grant.institutionId !== actor.institutionId; or when !institution | `src/lib/errors.js:18`, `src/lib/errors.js:18` |
| 404 | grants.getForInstitution: grant does not exist or grant.institutionId !== actor.institutionId | `src/services/grants.js:41-45`, `src/lib/errors.js:18` |
| 404 | grants.institution(grant.institutionId) finds no institution for grant.institutionId | `src/services/grants.js:35-39`, `src/lib/errors.js:18` |

## GET /api/institution/overview

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via institutionOf → currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/institution.js:39` |
| 200 | institution resolved successfully; recent transactions, student lookups, and audit summary computed without error | `src/routes/institution.js:35-44` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | currentUser(res) finds no res.locals.user when resolving institution via institutionOf | `src/routes/middleware.js:36-40` |
| 403 | 403 when !roles.includes(user.role) | `src/lib/errors.js:17` |
| 404 | 404 when !institution | `src/lib/errors.js:18` |
| 404 | ctx.grants.institution(institutionId) finds no institution matching the current user's institutionId | `src/services/grants.js:35-39` |

## GET /api/institution/reviews

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via institutionOf → currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/institution.js:139` |
| 200 | Handler completes: pending reviews fetched, students and grants resolved, and JSON response built successfully | `src/routes/institution.js:139-144` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | currentUser(res) finds no res.locals.user when institutionOf() calls it | `src/routes/middleware.js:36-40` |
| 403 | 403 when !roles.includes(user.role) | `src/lib/errors.js:17` |
| 404 | 404 when !institution | `src/lib/errors.js:18` |
| 404 | institutionOf() resolves an institution id that does not exist in the institutions store | `src/services/grants.js:35-39` |

## GET /api/institution/students

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via institutionOf → currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/institution.js:53` |
| 200 | institution resolved, students/credentials/grants fetched successfully, response JSON built and returned | `src/routes/institution.js:53-73` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | res.locals.user is not set when currentUser(res) is called | `src/routes/middleware.js:36-40`, `src/lib/errors.js:16` |
| 403 | 403 when !roles.includes(user.role) | `src/lib/errors.js:17` |
| 404 | 404 when !institution | `src/lib/errors.js:18` |
| 404 | institutionOf(res) resolves an institutionId whose institution record is not found by ctx.store.get('institutions', ...) | `src/services/grants.js:35-39`, `src/lib/errors.js:18` |

## GET /api/institution/transactions

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via institutionOf → currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/institution.js:151` |
| 200 | institution resolved successfully and transactions listed and mapped without error | `src/routes/institution.js:147-152` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | currentUser(res) finds no res.locals.user, thrown when institutionOf(res) calls currentUser(res) | `src/routes/middleware.js:36-40`, `src/lib/errors.js:16` |
| 403 | 403 when !roles.includes(user.role) | `src/lib/errors.js:17` |
| 404 | 404 when !institution | `src/lib/errors.js:18` |
| 404 | ctx.grants.institution(institutionId) finds no institution matching the current user's institutionId | `src/services/grants.js:35-39`, `src/lib/errors.js:18` |

## GET /api/issuer/{institutionId}/did.json

- **Module:** issuer
- **Access:** TBD (OQ-118)

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `institutionId` | path | unknown | yes | — | `src/routes/public.js:30-31` |

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/public.js:31` |
| 200 | didDocument() resolves successfully and res.json() sends the DID document | `src/routes/public.js:30-32`, `src/vc/issuer.js:56-70` |
| 400 | 400 when !result.success | `src/lib/errors.js:15` |
| 404 | 404 when !institution | `src/lib/errors.js:18` |
| 404 | identity() looks up the institution via this.store.get('institutions', institutionId) and it does not exist | `src/vc/issuer.js:42-44`, `src/lib/errors.js:18` |

## GET /api/issuer/{institutionId}/status/1

- **Module:** issuer
- **Access:** TBD (OQ-120)

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `institutionId` | path | unknown | yes | — | `src/routes/public.js:35` |

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/public.js:35` |
| 400 | 400 when !result.success | `src/lib/errors.js:15` |
| 400 | parse(idParam, req.params.institutionId) fails schema validation (schema.safeParse returns success: false), throwing badRequest with issue details. | `src/lib/errors.js:15`, `src/routes/middleware.js:53-62` |
| 404 | 404 when !institution | `src/lib/errors.js:18` |
| 404 | statusListCredential calls identity(institutionId), which looks up the institution in the store; if not found, notFound() is thrown. | `src/vc/issuer.js:42-44`, `src/lib/errors.js:18` |

## GET /api/merchants

- **Module:** merchants
- **Access:** role auditor, institution_admin, student only (requireRole(…)) — `src/routes/public.js:49`, `src/lib/errors.js:16`, `src/routes/public.js:49`

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/public.js:50` |
| 200 | Request passes requireRole and handler returns the list of merchants from ctx.merchants.list() | `src/routes/public.js:50`, `src/services/merchants.js:12-14`, `src/store/store.js:58-60` |
| 401 | 401 when !user | `src/lib/errors.js:16` |
| 403 | 403 when !roles.includes(user.role) | `src/lib/errors.js:17` |
| 403 | TBD (OQ-122) | `src/routes/public.js:49` |

## GET /api/meta

- **Module:** meta
- **Access:** role auditor, institution_admin, student only (requireRole(…)) — `src/routes/public.js:38`, `src/lib/errors.js:16`, `src/routes/public.js:38`

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/public.js:39` |
| 200 | user passes requireRole check; handler returns JSON meta payload | `src/routes/public.js:38-47`, `src/consent/policy.js:55-69` |
| 401 | 401 when !user | `src/lib/errors.js:16` |
| 401 | requireRole/authenticate middleware rejects unauthenticated request (handled by authenticate(ctx.auth) app-level middleware, not shown in detail) | `src/routes/public.js:38` |
| 403 | 403 when !roles.includes(user.role) | `src/lib/errors.js:17` |
| 403 | authenticated user's role is not one of 'student', 'institution_admin', 'auditor' per requireRole middleware | `src/routes/public.js:38` |

## GET /api/student/grants/{grantId}

- **Module:** student
- **Access:** role student only (requireRole('student')). conditions: via student → currentUser → unauthorised: 401 when !user; via student → forbidden: 403 when !record — `src/app.js:44`, `src/lib/errors.js:16`, `src/app.js:44`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `grantId` | path | unknown (validated via idParam schema, s | yes | must pass idParam.safeParse validation in parse() | `src/routes/student.js:77`, `src/routes/middleware.js:53-62` |

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/student.js:78` |
| 200 | grant found for student, institution found, and response built successfully | `src/routes/student.js:78-81` |
| 400 | 400 when !result.success | `src/lib/errors.js:15` |
| 400 | req.params.grantId fails schema validation (idParam.safeParse) in parse() | `src/routes/middleware.js:53-62`, `src/lib/errors.js:15` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | res.locals.user is missing when currentUser(res) is called inside student() helper | `src/routes/middleware.js:36-40` |
| 403 | 403 when !roles.includes(user.role); or when !record | `src/lib/errors.js:17`, `src/lib/errors.js:17` |
| 403 | user.studentId is falsy or no matching student record exists in store, so record is undefined | `src/routes/student.js:44-49`, `src/lib/errors.js:17` |
| 404 | 404 when !grant // grant.studentId !== actor.studentId; or when !institution | `src/lib/errors.js:18`, `src/lib/errors.js:18` |
| 404 | grant does not exist in store, or grant.studentId does not match actor.studentId | `src/services/grants.js:47-51`, `src/lib/errors.js:18` |
| 404 | institution record for grant.institutionId does not exist in store | `src/services/grants.js:35-39`, `src/lib/errors.js:18` |

## GET /api/student/overview

- **Module:** student
- **Access:** role student only (requireRole('student')). conditions: via student → currentUser → unauthorised: 401 when !user; via student → forbidden: 403 when !record — `src/app.js:44`, `src/lib/errors.js:16`, `src/app.js:44`

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/student.js:61` |
| 200 | student record, institution found, grants, and wallet/credentials successfully assembled | `src/routes/student.js:61-72` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | currentUser(res) finds no user on res.locals.user | `src/routes/middleware.js:36-40` |
| 403 | 403 when !roles.includes(user.role); or when !record | `src/lib/errors.js:17`, `src/lib/errors.js:17` |
| 403 | user.studentId is falsy, or ctx.store.get('students', user.studentId) returns no record | `src/routes/student.js:44-49`, `src/lib/errors.js:17` |
| 404 | 404 when !institution | `src/lib/errors.js:18` |
| 404 | ctx.grants.institution(record.institutionId) finds no institution for the student's institutionId | `src/services/grants.js:35-39`, `src/lib/errors.js:18` |

## POST /api/auth/login

- **Module:** auth
- **Access:** TBD (OQ-125)

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `username` | body | string | yes | used lower-cased as part of rate-limit key and matched case-insensitively via collation | `src/routes/auth.js:28`, `src/auth/auth.js:27-29` |
| `password` | body | string | yes | — | `src/routes/auth.js:28`, `src/auth/auth.js:27-29` |
| `issueBearerToken` | body | boolean | no | when truthy, response includes a token field | `src/routes/auth.js:37` |

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/auth.js:37` |
| 200 | body validates, attempts not rate-limited, and credentials match: session is created, cookie set, and JSON response returned | `src/routes/auth.js:27-37`, `src/auth/auth.js:45-49` |
| 400 | 400 when !result.success | `src/lib/errors.js:15` |
| 400 | req.body fails loginSchema.safeParse in parse() | `src/routes/middleware.js:53-60`, `src/lib/errors.js:15` |
| 401 | 401 when !user // expected.length !== candidate.length // !timingSafeEqual(candidate, expected) | `src/lib/errors.js:16` |
| 401 | no user found for username, or candidate scrypt hash length/content does not match expected hash (timing-safe compare fails) | `src/auth/auth.js:35-43`, `src/lib/errors.js:16` |
| 415 | 415 when ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json') | `src/routes/middleware.js:47-48` |
| 429 | 429 when entry && entry.resetAt > now && entry.count >= MAX_ATTEMPTS | `src/lib/errors.js:21` |
| 429 | an existing attempts entry for clientKey:username has not expired (resetAt > now) and its count >= MAX_ATTEMPTS | `src/auth/auth.js:31-32`, `src/lib/errors.js:21` |

## POST /api/auth/logout

- **Module:** auth
- **Access:** TBD (OQ-126)

| Status | When | Source |
|---|---|---|
| 204 | 204 when otherwise | `src/routes/auth.js:42` |
| 204 | Always: handler clears the auth cookie and returns an empty 204 response with no checks performed | `src/routes/auth.js:41-42`, `src/routes/auth.js:42` |
| 415 | 415 when ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json') | `src/routes/middleware.js:47-48` |

## POST /api/dev/reset

- **Module:** dev
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via forbidden: 403 when !ctx.config.allowDemoReset — `src/app.js:47`, `src/lib/errors.js:16`, `src/app.js:47`

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/app.js:51` |
| 401 | 401 when !user | `src/lib/errors.js:16` |
| 403 | 403 when !roles.includes(user.role); or when !ctx.config.allowDemoReset | `src/lib/errors.js:17`, `src/lib/errors.js:17` |
| 403 | ctx.config.allowDemoReset is falsy | `src/app.js:48`, `src/lib/errors.js:17` |
| 415 | 415 when ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json') | `src/routes/middleware.js:47-48` |

## POST /api/institution/credentials

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via institutionOf → currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `studentId` | body | unknown (validated by issueSchema, schem | yes | — | `src/routes/institution.js:176` |

| Status | When | Source |
|---|---|---|
| 201 | 201 when otherwise | `src/routes/institution.js:181` |
| 201 | Credential successfully issued and received into wallet | `src/routes/institution.js:181` |
| 400 | 400 when !result.success | `src/lib/errors.js:15` |
| 400 | req.body fails issueSchema.safeParse validation (parse()) | `src/routes/middleware.js:53-62` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | currentUser(res) finds no res.locals.user (called via institutionOf) | `src/routes/middleware.js:36-40` |
| 403 | 403 when !roles.includes(user.role) | `src/lib/errors.js:17` |
| 404 | 404 when !institution; or when !student // student.institutionId !== institution.id; or when format === 'vc+sd-jwt' and !student; or when !student | `src/lib/errors.js:18`, `src/lib/errors.js:18`, `src/lib/errors.js:18` |
| 404 | identity() called inside issueEligibilityCredential finds no institution for student.institutionId | `src/vc/issuer.js:44` |
| 404 | inside issueEligibilityCredential: student re-fetched by studentId is not found (bbs-2023 path) | `src/vc/issuer.js:86` |
| 404 | institutionOf -> ctx.grants.institution finds no institution for currentUser's institutionId | `src/services/grants.js:35-39` |
| 404 | student lookup returns falsy or student.institutionId !== institution.id | `src/routes/institution.js:178` |
| 409 | 409 when courseEnd && courseEnd <= now | `src/lib/errors.js:19` |
| 409 | student.enrolmentUntil date (courseEnd) is in the past or now relative to current time | `src/vc/issuer.js:95` |
| 415 | 415 when ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json') | `src/routes/middleware.js:47-48` |

## POST /api/institution/credentials/{credentialId}/revoke

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via institutionOf → currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `credentialId` | path | unknown (validated by idParam schema) | yes | — | `src/routes/institution.js:186` |
| `reason` | body | unknown (validated by revokeSchema) | no | — | `src/routes/institution.js:189` |

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/institution.js:190` |
| 200 | Credential found and owned by institution, request body valid: returns existing record unchanged if already REVOKED, otherwise revokes and returns updated credential | `src/routes/institution.js:190` |
| 400 | 400 when !result.success | `src/lib/errors.js:15` |
| 400 | parse(idParam, req.params.credentialId) fails schema validation | `src/routes/middleware.js:53-62`, `src/lib/errors.js:15` |
| 400 | parse(revokeSchema, req.body) fails schema validation | `src/routes/middleware.js:53-62`, `src/lib/errors.js:15` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | res.locals.user is not set when currentUser is called (via institutionOf) | `src/routes/middleware.js:36-40` |
| 403 | 403 when !roles.includes(user.role) | `src/lib/errors.js:17` |
| 404 | 404 when !institution; or when !existing // existing.institutionId !== institution.id; or when not (existing.status === 'REVOKED') and !credential | `src/lib/errors.js:18`, `src/lib/errors.js:18`, `src/lib/errors.js:18` |
| 404 | existing is falsy or existing.institutionId does not match institution.id | `src/routes/institution.js:187-188`, `src/lib/errors.js:18` |
| 404 | inside ctx.issuer.revoke, the credential is not found by its id (race condition after existing check) | `src/vc/issuer.js:186-187`, `src/lib/errors.js:18` |
| 404 | institutionOf: ctx.grants.institution finds no institution for the current user's institutionId | `src/services/grants.js:35-39` |
| 415 | 415 when ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json') | `src/routes/middleware.js:47-48` |

## POST /api/institution/grants

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `studentId` | body | string | yes | must reference an existing student belonging to the acting institution | `src/services/grants.js:73` |
| `amountPaise` | body | integer | yes | must be >= input.rules.maxTransactionPaise | `src/services/grants.js:75` |
| `programName` | body | string | yes | used to check for duplicate open grants per student, and converted to a slug for programRef | `src/services/grants.js:78`, `src/services/grants.js:87` |
| `validityMonths` | body | number | yes | used with addMonths(now, validityMonths) to compute validUntil | `src/services/grants.js:89` |

| Status | When | Source |
|---|---|---|
| 201 | 201 when otherwise | `src/routes/institution.js:113` |
| 201 | grant is created successfully and grantResponse(grant) resolves | `src/routes/institution.js:113` |
| 400 | 400 when input.rules.maxTransactionPaise > input.amountPaise; or when !result.success | `src/lib/errors.js:15`, `src/lib/errors.js:15` |
| 400 | input.rules.maxTransactionPaise is greater than input.amountPaise | `src/services/grants.js:75`, `src/lib/errors.js:15` |
| 400 | req.body fails schema.safeParse in parse(createGrantSchema, req.body) | `src/routes/middleware.js:54-60`, `src/lib/errors.js:15` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | res.locals.user is not set when currentUser(res) is called | `src/routes/middleware.js:37-39`, `src/lib/errors.js:16` |
| 403 | 403 when !roles.includes(user.role) | `src/lib/errors.js:17` |
| 404 | 404 when !institution; or when !student // student.institutionId !== institution.id | `src/lib/errors.js:18`, `src/lib/errors.js:18` |
| 404 | ctx.grants.institution(actor.institutionId) finds no institution record for the actor's institutionId | `src/services/grants.js:36-37`, `src/lib/errors.js:18` |
| 404 | the student lookup by input.studentId returns nothing, or the found student's institutionId does not match the institution's id | `src/services/grants.js:73-74`, `src/lib/errors.js:18` |
| 409 | 409 when duplicate | `src/lib/errors.js:19` |
| 409 | a grant already exists for the same studentId and programName with status in OPEN_STATUSES | `src/services/grants.js:76-81`, `src/lib/errors.js:19` |
| 415 | 415 when ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json') | `src/routes/middleware.js:47-48` |

## POST /api/institution/grants/{grantId}/status

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `grantId` | path | unknown | yes | — | `src/routes/institution.js:126` |
| `status` | body | unknown | yes | — | `src/routes/institution.js:125-126` |
| `reason` | body | unknown | yes | — | `src/routes/institution.js:125-126` |

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/institution.js:127` |
| 200 | Status change succeeds and response is serialized via grantResponse | `src/routes/institution.js:127` |
| 400 | 400 when !result.success | `src/lib/errors.js:15` |
| 400 | req.body fails statusSchema validation | `src/routes/middleware.js:53-62`, `src/lib/errors.js:15` |
| 400 | req.params.grantId fails idParam validation | `src/routes/middleware.js:53-62`, `src/lib/errors.js:15` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | No authenticated user present on res.locals.user | `src/routes/middleware.js:36-40`, `src/lib/errors.js:16` |
| 403 | 403 when !roles.includes(user.role) | `src/lib/errors.js:17` |
| 404 | 404 when !grant // grant.institutionId !== actor.institutionId; or when !institution | `src/lib/errors.js:18`, `src/lib/errors.js:18` |
| 404 | Grant not found or grant's institutionId does not match actor's institutionId (getForInstitution) | `src/services/grants.js:41-45`, `src/lib/errors.js:18` |
| 404 | Institution lookup in grantResponse fails to find the institution for grant.institutionId | `src/services/grants.js:35-39`, `src/lib/errors.js:18` |
| 409 | 409 when grant.status === status; or when status === 'ACTIVE' && grant.status !== 'SUSPENDED' | `src/lib/errors.js:19`, `src/lib/errors.js:19` |
| 409 | Grant's current status already equals requested status (applyStatusLocked) | `src/services/grants.js:383`, `src/lib/errors.js:19` |
| 409 | Requested status is ACTIVE but current grant status is not SUSPENDED | `src/services/grants.js:384`, `src/lib/errors.js:19` |
| 415 | 415 when ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json') | `src/routes/middleware.js:47-48` |

## POST /api/institution/students

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Status | When | Source |
|---|---|---|
| 201 | 201 when otherwise | `src/routes/institution.js:77` |
| 201 | create() resolves successfully, returning { student, credential, login } | `src/routes/institution.js:77` |
| 400 | 400 when input.dateOfBirth >= today; or when input.enrolmentUntil < today; or when !result.success | `src/lib/errors.js:15`, `src/lib/errors.js:15`, `src/lib/errors.js:15` |
| 400 | input.dateOfBirth >= today | `src/services/students.js:38`, `src/lib/errors.js:15` |
| 400 | input.enrolmentUntil < today | `src/services/students.js:39`, `src/lib/errors.js:15` |
| 400 | req.body fails createStudentSchema.safeParse in parse() | `src/routes/middleware.js:54-59`, `src/lib/errors.js:15` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | res.locals.user is absent when currentUser(res) is called | `src/routes/middleware.js:38`, `src/lib/errors.js:16` |
| 403 | 403 when !roles.includes(user.role) | `src/lib/errors.js:17` |
| 404 | 404 when !student; or when an error was thrown in the try block and credentialId and !credential | `src/lib/errors.js:18`, `src/lib/errors.js:18` |
| 404 | issueEligibilityCredential cannot find the just-inserted student record by studentId | `src/vc/issuer.js:86`, `src/lib/errors.js:18` |
| 409 | 409 when this.d.store.get('students', input.studentId); or when this.d.store.findOne('users', { username: input.username }, { collation: CASE_INSENSITIVE…; or when this.d.store.findOne('students', { institutionId: actor.institutionId, email: input.email…; or when courseEnd && courseEnd <= now; or wh | `src/lib/errors.js:19`, `src/lib/errors.js:19`, `src/lib/errors.js:19` |
| 409 | a caught error during the insert sequence has err.code === 11000 (Mongo duplicate key) | `src/services/students.js:69`, `src/lib/errors.js:19` |
| 409 | a student with input.studentId already exists in the students collection | `src/services/students.js:40`, `src/lib/errors.js:19` |
| 409 | a student with the same institutionId and email already exists | `src/services/students.js:42`, `src/lib/errors.js:19` |
| 409 | a user with the same username (case-insensitive) already exists | `src/services/students.js:41`, `src/lib/errors.js:19` |
| 409 | the student's enrolmentUntil date (courseEnd) is already <= now at credential issuance time | `src/vc/issuer.js:95`, `src/lib/errors.js:19` |
| 415 | 415 when ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json') | `src/routes/middleware.js:47-48` |

## POST /api/institution/transactions/{txnRef}/review

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `txnRef` | path | unknown | yes | — | `src/routes/institution.js:157` |
| `body` | body | object | yes | — | `src/routes/institution.js:156` |
| `outcome` | body | string | yes | APPROVED, None | `src/services/payments.js:196`, `src/services/payments.js:228` |
| `note` | body | string | no | — | `src/services/payments.js:219`, `src/services/payments.js:229` |

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/institution.js:158` |
| 200 | review completes and response is serialized via transactionView | `src/routes/institution.js:158` |
| 400 | 400 when !result.success | `src/lib/errors.js:15` |
| 400 | req.body fails reviewSchema validation, or req.params.txnRef fails idParam validation | `src/routes/middleware.js:54-59`, `src/lib/errors.js:15` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | res.locals.user is not set when currentUser(res) is called | `src/routes/middleware.js:37-38`, `src/lib/errors.js:16` |
| 403 | 403 when !roles.includes(user.role) | `src/lib/errors.js:17` |
| 404 | 404 when !existing // existing.institutionId !== actor.institutionId | `src/lib/errors.js:18` |
| 404 | no transaction with that txnRef exists, or its institutionId does not match actor.institutionId | `src/services/payments.js:188-189`, `src/lib/errors.js:18` |
| 409 | 409 when txn.status !== 'PENDING_REVIEW'; or when input.outcome === 'APPROVED' and grant.status !== 'ACTIVE'; or when input.outcome === 'APPROVED' and now >= Date.parse(grant.validUntil); or when input.outcome === 'APPROVED' and txn.amountPaise > availablePaise(grant) + txn.amountPaise; or when inpu | `src/lib/errors.js:19`, `src/lib/errors.js:19`, `src/lib/errors.js:19` |
| 409 | input.outcome is 'APPROVED' and grant.status is not 'ACTIVE' | `src/services/payments.js:196-198`, `src/lib/errors.js:19` |
| 415 | 415 when ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json') | `src/routes/middleware.js:47-48` |
| 503 | ledger.submit('RecordReview', ...) throws a LedgerError with code 'UNAVAILABLE' | `src/services/payments.js:214-223`, `src/services/payments.js:334-339` |

## POST /api/student/aadhaar/sample-proof

- **Module:** student
- **Access:** role student only (requireRole('student')). conditions: via student → currentUser → unauthorised: 401 when !user; via student → forbidden: 403 when !record — `src/app.js:44`, `src/lib/errors.js:16`, `src/app.js:44`

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/student.js:102` |
| 400 | 400 when !result.success | `src/lib/errors.js:15` |
| 400 | parse(sampleProofSchema, req.body ?? {}) fails safeParse validation | `src/routes/middleware.js:53-62` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | currentUser(res) finds no res.locals.user (called within student() helper) | `src/routes/middleware.js:36-40` |
| 403 | 403 when !roles.includes(user.role); or when !record | `src/lib/errors.js:17`, `src/lib/errors.js:17` |
| 403 | student() helper: user has no studentId or the student record is not found in the store | `src/routes/student.js:44-49` |
| 404 | 404 when ctx.ovse.id !== 'SIMULATED' | `src/lib/errors.js:18` |
| 415 | 415 when ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json') | `src/routes/middleware.js:47-48` |

## POST /api/student/grants/{grantId}/eligibility/identity

- **Module:** student
- **Access:** role student only (requireRole('student')). conditions: via student → currentUser → unauthorised: 401 when !user; via student → forbidden: 403 when !record — `src/app.js:44`, `src/lib/errors.js:16`, `src/app.js:44`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `body` | body | object | yes | — | `src/routes/student.js:92` |
| `grantId` | path | string | yes | — | `src/routes/student.js:93` |
| `aadhaarConsent` | body | unknown | yes | must be truthy or unprocessable(CONSENT_REQUIRED) is thrown; exact type not shown | `src/services/grants.js:246` |
| `challengeId` | body | unknown | yes | used to look up a challenge via openChallenge; must correspond to an existing, unused, unexpired challenge bound to the grant | `src/services/grants.js:248` |
| `proof` | body | unknown | yes | passed to provider.verifySignature(proof); exact type not shown | `src/identity/aadhaar-ovse.js:95` |

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/student.js:93` |
| 400 | 400 when !result.success | `src/lib/errors.js:15` |
| 400 | req.body fails identitySchema.safeParse, or req.params.grantId fails idParam.safeParse | `src/routes/middleware.js:53-62` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | res.locals.user is not set when currentUser(res) is called | `src/routes/middleware.js:36-40` |
| 403 | 403 when !roles.includes(user.role); or when !record | `src/lib/errors.js:17`, `src/lib/errors.js:17` |
| 403 | user.studentId is missing or no student record found in store for user.studentId | `src/routes/student.js:44-49` |
| 404 | 404 when !grant // grant.studentId !== actor.studentId; or when !student | `src/lib/errors.js:18`, `src/lib/errors.js:18` |
| 404 | grant does not exist in store or grant.studentId does not match actor.studentId | `src/services/grants.js:47-51` |
| 404 | student record for grant.studentId not found in store after challenge is opened | `src/services/grants.js:249-250` |
| 409 | 409 when grant.status !== 'PENDING_ELIGIBILITY' | `src/lib/errors.js:19` |
| 409 | grant.status !== 'PENDING_ELIGIBILITY' | `src/services/grants.js:242-245` |
| 415 | 415 when ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json') | `src/routes/middleware.js:47-48` |
| 422 | 422 when !input.aadhaarConsent; or when !challenge // challenge.grantId !== grant.id // challenge.studentId !== grant.studentId /… | `src/lib/errors.js:20`, `src/lib/errors.js:20` |
| 422 | challenge not found, or challenge.grantId/studentId mismatch, or challenge.usedAt set, or challenge expired (Date.parse(challenge.expiresAt) <= now) | `src/services/grants.js:223-235` |
| 422 | input.aadhaarConsent is falsy | `src/services/grants.js:246` |

## POST /api/student/grants/{grantId}/eligibility/request

- **Module:** student
- **Access:** role student only (requireRole('student')). conditions: via student → currentUser → unauthorised: 401 when !user; via student → forbidden: 403 when !record — `src/app.js:44`, `src/lib/errors.js:16`, `src/app.js:44`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `grantId` | path | unknown (validated by idParam schema) | yes | must pass idParam.safeParse via parse() helper | `src/routes/student.js:84-86`, `src/routes/middleware.js:53-62` |

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/student.js:86` |
| 200 | requestEligibility completes without throwing; handler returns res.json(result) | `src/routes/student.js:84-87`, `src/services/grants.js:179-220` |
| 400 | 400 when !result.success | `src/lib/errors.js:15` |
| 400 | parse(idParam, req.params.grantId) fails schema validation on grantId path param | `src/routes/middleware.js:53-59` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | currentUser(res) finds no user on res.locals (called inside student()) | `src/routes/middleware.js:36-39` |
| 403 | 403 when !roles.includes(user.role); or when !record | `src/lib/errors.js:17`, `src/lib/errors.js:17` |
| 403 | student() finds no student record for user.studentId in the students store | `src/routes/student.js:44-49`, `src/lib/errors.js:17` |
| 404 | 404 when !grant // grant.studentId !== actor.studentId; or when !institution | `src/lib/errors.js:18`, `src/lib/errors.js:18` |
| 404 | getForStudent finds no grant with the given id, or the grant's studentId does not match actor.studentId | `src/services/grants.js:47-51`, `src/lib/errors.js:18` |
| 404 | institution(grant.institutionId) finds no institution record in the store | `src/services/grants.js:35-38`, `src/lib/errors.js:18` |
| 409 | 409 when grant.status !== 'PENDING_ELIGIBILITY' | `src/lib/errors.js:19` |
| 415 | 415 when ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json') | `src/routes/middleware.js:47-48` |

## POST /api/student/grants/{grantId}/eligibility/verify

- **Module:** student
- **Access:** role student only (requireRole('student')). conditions: via student → currentUser → unauthorised: 401 when !user; via student → forbidden: 403 when !record — `src/app.js:44`, `src/lib/errors.js:16`, `src/app.js:44`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `body` | body | object | yes | validated by verifySchema via parse(); exact field shape (challengeId, consentAccepted, termsHash, presentation) inferred only from usage in verifyEligibility, not shown as a schema definition | `src/routes/student.js:119` |
| `challengeId` | body | string | yes | used to look up challenge via openChallenge | `src/services/grants.js:270` |
| `presentation` | body | string | yes | passed to ctx.verifier.verify as the VC presentation | `src/services/grants.js:283` |

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/student.js:121` |
| 400 | 400 when !result.success | `src/lib/errors.js:15` |
| 400 | req.body fails verifySchema.safeParse, or req.params.grantId fails idParam.safeParse | `src/routes/middleware.js:53-60` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | currentUser(res) finds no res.locals.user | `src/routes/middleware.js:36-39` |
| 403 | 403 when !roles.includes(user.role); or when !record | `src/lib/errors.js:17`, `src/lib/errors.js:17` |
| 403 | authenticated user has no studentId or no matching student record in store | `src/routes/student.js:44-49` |
| 404 | 404 when !grant // grant.studentId !== actor.studentId; or when !institution | `src/lib/errors.js:18`, `src/lib/errors.js:18` |
| 404 | ctx.grants.institution(grant.institutionId) finds no institution record (called after verifyEligibility for building the response grantView) | `src/services/grants.js:35-38` |
| 404 | grant does not exist in store or grant.studentId does not match actor.studentId (inside verifyEligibility -> getForStudent) | `src/services/grants.js:47-51` |
| 409 | 409 when grant.status !== 'PENDING_ELIGIBILITY' | `src/lib/errors.js:19` |
| 409 | grant.status !== 'PENDING_ELIGIBILITY' | `src/services/grants.js:267` |
| 415 | 415 when ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json') | `src/routes/middleware.js:47-48` |
| 422 | 422 when !challenge // challenge.grantId !== grant.id // challenge.studentId !== grant.studentId /…; or when c.usedAt; or when !input.consentAccepted; or when input.termsHash !== terms.hash; or when !verification.verified | `src/lib/errors.js:20`, `src/lib/errors.js:20`, `src/lib/errors.js:20` |
| 422 | atomic store.update on challenge finds c.usedAt already set (race on concurrent requests) | `src/services/grants.js:272-276` |
| 422 | input.consentAccepted is falsy | `src/services/grants.js:278` |
| 422 | input.termsHash !== terms.hash | `src/services/grants.js:280` |
| 422 | openChallenge: challenge missing, grantId/studentId mismatch, already used, or expired | `src/services/grants.js:223-233` |
| 422 | verification.verified is false after credential and Aadhaar identity checks | `src/services/grants.js:305-307` |

## POST /api/student/grants/{grantId}/payments

- **Module:** student
- **Access:** role student only (requireRole('student')). conditions: via student → currentUser → unauthorised: 401 when !user; via student → forbidden: 403 when !record — `src/app.js:44`, `src/lib/errors.js:16`, `src/app.js:44`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `grantId` | path | unknown (validated by idParam schema, sc | yes | — | `src/routes/student.js:134` |
| `body` | body | object (validated by paymentSchema, sche | yes | — | `src/routes/student.js:133` |

| Status | When | Source |
|---|---|---|
| 201 | 201 when otherwise | `src/routes/student.js:136` |
| 201 | Payment initiated successfully (decision recorded on ledger, transaction and possibly grant updated); response built from the resulting transaction and grant | `src/routes/student.js:136-139` |
| 400 | 400 when !result.success | `src/lib/errors.js:15` |
| 400 | req.body fails paymentSchema.safeParse, or req.params.grantId fails idParam.safeParse | `src/routes/middleware.js:53-61` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | No authenticated user present in res.locals.user (via currentUser called inside student()) | `src/routes/middleware.js:36-39` |
| 403 | 403 when !roles.includes(user.role); or when !record | `src/lib/errors.js:17`, `src/lib/errors.js:17` |
| 403 | Authenticated user has no studentId or no matching student record found in store | `src/routes/student.js:44-48` |
| 404 | 404 when !grant // grant.studentId !== actor.studentId; or when !institution | `src/lib/errors.js:18`, `src/lib/errors.js:18` |
| 404 | Grant does not exist in store or its studentId does not match the acting student (checked by initiate -> getForStudent before mutex lock) | `src/services/grants.js:47-50` |
| 415 | 415 when ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json') | `src/routes/middleware.js:47-48` |
| 503 | Ledger submit of RecordDecision throws a LedgerError with code UNAVAILABLE (also applies to the retry submit after a recoverable ledger rejection, or to any other ledger error not matching the recoverable rejection set) | `src/services/payments.js:130-140`, `src/services/payments.js:334-338` |

## POST /api/student/grants/{grantId}/payments/preview

- **Module:** student
- **Access:** role student only (requireRole('student')). conditions: via student → currentUser → unauthorised: 401 when !user; via student → forbidden: 403 when !record — `src/app.js:44`, `src/lib/errors.js:16`, `src/app.js:44`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `body` | body | object | yes | — | `src/routes/student.js:127` |
| `grantId` | path | string | yes | — | `src/routes/student.js:128` |

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/student.js:128` |
| 200 | Handler completes successfully and returns the computed preview | `src/routes/student.js:125-129`, `src/services/payments.js:87-101` |
| 400 | 400 when !result.success | `src/lib/errors.js:15` |
| 400 | req.body fails paymentSchema.safeParse, or req.params.grantId fails idParam.safeParse | `src/routes/middleware.js:53-62` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | res.locals.user is missing when currentUser(res) is called inside student() | `src/routes/middleware.js:36-40` |
| 403 | 403 when !roles.includes(user.role); or when !record | `src/lib/errors.js:17`, `src/lib/errors.js:17` |
| 403 | user.studentId is falsy or no matching student record is found in the store | `src/routes/student.js:44-49` |
| 404 | 404 when !grant // grant.studentId !== actor.studentId | `src/lib/errors.js:18` |
| 404 | grant does not exist in store or grant.studentId does not match actor.studentId | `src/services/grants.js:47-51` |
| 415 | 415 when ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json') | `src/routes/middleware.js:47-48` |

## POST /api/student/grants/{grantId}/withdraw-consent

- **Module:** student
- **Access:** role student only (requireRole('student')). conditions: via student → currentUser → unauthorised: 401 when !user; via student → forbidden: 403 when !record — `src/app.js:44`, `src/lib/errors.js:16`, `src/app.js:44`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `grantId` | path | unknown (validated via idParam schema) | yes | Must pass schema validation via parse(idParam, req.params.grantId) | `src/routes/student.js:144` |

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/student.js:145` |
| 200 | Grant consent is successfully withdrawn (or declined if PENDING_ELIGIBILITY) and response view is built | `src/routes/student.js:144-145` |
| 400 | 400 when !result.success | `src/lib/errors.js:15` |
| 400 | req.params.grantId fails schema validation in parse(idParam, ...) | `src/routes/middleware.js:53-62` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | res.locals.user is not set when currentUser is called inside student() | `src/routes/middleware.js:36-40` |
| 403 | 403 when !roles.includes(user.role); or when !record | `src/lib/errors.js:17`, `src/lib/errors.js:17` |
| 403 | Authenticated user has no studentId or no matching student record found in store | `src/routes/student.js:44-49` |
| 404 | 404 when !grant // grant.studentId !== actor.studentId; or when !institution | `src/lib/errors.js:18`, `src/lib/errors.js:18` |
| 404 | No grant exists for grantId or grant.studentId does not match actor.studentId (in getForStudent, called within withdrawConsent) | `src/services/grants.js:47-51` |
| 404 | ctx.grants.institution(grant.institutionId) finds no institution matching institutionId when building the response view | `src/services/grants.js:35-39` |
| 409 | 409 when grant.status === 'CLOSED' // grant.status === 'EXPIRED'; or when grant.status === status | `src/lib/errors.js:19`, `src/lib/errors.js:19` |
| 409 | grant.status is CLOSED or EXPIRED when withdrawConsent is called | `src/services/grants.js:346` |
| 415 | 415 when ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json') | `src/routes/middleware.js:47-48` |

## POST /api/student/wallet/present

- **Module:** student
- **Access:** role student only (requireRole('student')). conditions: via student → currentUser → unauthorised: 401 when !user; via student → forbidden: 403 when !record — `src/app.js:44`, `src/lib/errors.js:16`, `src/app.js:44`

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/student.js:114` |
| 400 | 400 when !result.success; or when unknown.length | `src/lib/errors.js:15`, `src/lib/errors.js:15` |
| 400 | req.body fails presentSchema.safeParse in parse() | `src/routes/middleware.js:53-62`, `src/lib/errors.js:15` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | currentUser(res) finds no user on res.locals (called inside student() helper) | `src/routes/middleware.js:36-40`, `src/lib/errors.js:16` |
| 403 | 403 when !roles.includes(user.role); or when !record | `src/lib/errors.js:17`, `src/lib/errors.js:17` |
| 403 | user.studentId is missing or store.get('students', user.studentId) returns no record | `src/routes/student.js:44-49`, `src/lib/errors.js:17` |
| 404 | 404 when body.audience !== ctx.verifierAudience; or when !credential | `src/lib/errors.js:18`, `src/lib/errors.js:18` |
| 404 | body.audience does not equal ctx.verifierAudience | `src/lib/errors.js:18` |
| 404 | wallet.present: no credential in wallet.credentials matches credentialId | `src/vc/wallet.js:91-92`, `src/lib/errors.js:18` |
| 415 | 415 when ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json') | `src/routes/middleware.js:47-48` |

## PUT /api/institution/grants/{grantId}/policy

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `rules` | body | object (spendingRulesSchema) | yes | — | `src/routes/institution.js:118` |
| `rules.permittedCategories` | body | array of category enum | yes | min 1 item, no duplicates (superRefine check) | `src/consent/policy.js:12-23` |
| `rules.maxTransactionPaise` | body | integer | yes | int, min 100, max 1_000_000_000; also must not exceed grant.amountPaise (service-level check) | `src/consent/policy.js:7`, `src/consent/policy.js:14` |
| `rules.approvalThresholdPaise` | body | integer or null | yes | nullable paise schema; if not null must be below maxTransactionPaise (superRefine) | `src/consent/policy.js:15` |
| `rules.categoryLimitsPaise` | body | partial record of category to paise | yes | each key must be a permitted category (superRefine) | `src/consent/policy.js:16` |
| `rules.approvalRequiredCategories` | body | array of category enum | yes | each category must be in permittedCategories (superRefine) | `src/consent/policy.js:17` |
| `rules.merchantRule` | body | string enum | yes | VERIFIED_ONLY, REVIEW_UNVERIFIED | `src/consent/policy.js:18` |
| `rules.blockedMerchantIds` | body | array of string | yes | each matches /^[A-Za-z0-9_-]{3,64}$/, array max 100 | `src/consent/policy.js:19` |
| `rules.maxTransactionsPerDay` | body | integer | yes | int, min 1, max 50 | `src/consent/policy.js:20` |
| `rules.riskApprovalThreshold` | body | integer | yes | int, min 1, max 100; must be below riskFlagThreshold (superRefine) | `src/consent/policy.js:21` |
| `rules.riskFlagThreshold` | body | integer | yes | int, min 1, max 100 | `src/consent/policy.js:22` |
| `grantId` | path | string (idParam schema) | yes | — | `src/routes/institution.js:119` |

| Status | When | Source |
|---|---|---|
| 200 | 200 when otherwise | `src/routes/institution.js:120` |
| 200 | Policy update succeeds: grant updated, response built and returned as JSON | `src/routes/institution.js:120` |
| 400 | 400 when !result.success; or when rules.maxTransactionPaise > grant.amountPaise; or when hash === grant.policyHash | `src/lib/errors.js:15`, `src/lib/errors.js:15`, `src/lib/errors.js:15` |
| 400 | computed policy hash equals grant.policyHash (no actual change in rules) | `src/services/grants.js:146` |
| 400 | req.body fails spendingRulesSchema validation (via strictObject({rules: spendingRulesSchema})) | `src/routes/middleware.js:54-59` |
| 400 | req.params.grantId fails idParam schema validation | `src/routes/middleware.js:54-59` |
| 400 | rules.maxTransactionPaise is greater than grant.amountPaise | `src/services/grants.js:143` |
| 401 | 401 when !user | `src/lib/errors.js:16`, `src/lib/errors.js:16` |
| 401 | currentUser(res) finds no user on res.locals (no authenticated session) | `src/routes/middleware.js:37-38` |
| 403 | 403 when !roles.includes(user.role) | `src/lib/errors.js:17` |
| 404 | 404 when !grant // grant.institutionId !== actor.institutionId; or when !institution | `src/lib/errors.js:18`, `src/lib/errors.js:18` |
| 404 | grant does not exist in store, or grant.institutionId does not match actor.institutionId (getForInstitution) | `src/services/grants.js:43` |
| 404 | institution lookup for grant.institutionId (via buildPolicy -> this.institution) finds no record | `src/services/grants.js:36-37`, `src/services/grants.js:144` |
| 409 | 409 when grant.status === 'CLOSED' // grant.status === 'EXPIRED' | `src/lib/errors.js:19` |
| 409 | grant.status is CLOSED or EXPIRED | `src/services/grants.js:142` |
| 415 | 415 when ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json') | `src/routes/middleware.js:47-48` |
