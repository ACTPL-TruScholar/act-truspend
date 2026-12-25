# Interfaces

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `e17dda4b-8bd3-4978-b348-27c5b72331b8` on 25-12-2026. Status: Proposed._

## GET /api/audit/blocks

- **Module:** audit
- **Access:** role auditor, institution_admin only (requireRole(…)) — `src/app.js:46`, `src/lib/errors.js:16`, `src/app.js:46`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `limit` | query | number | no | integer, min 1, max 200, coerced from string, optional | `src/routes/audit.js:42` |

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/audit.js:43` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: auditor, institution_admin. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |

## GET /api/audit/events

- **Module:** audit
- **Access:** role auditor, institution_admin only (requireRole(…)). conditions: via scopeOf → currentUser → unauthorised: 401 when !user — `src/app.js:46`, `src/lib/errors.js:16`, `src/app.js:46`

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/audit.js:38` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: auditor, institution_admin. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |

## GET /api/audit/grants/{grantId}

- **Module:** audit
- **Access:** role auditor, institution_admin only (requireRole(…)). conditions: via scopeOf → currentUser → unauthorised: 401 when !user — `src/app.js:46`, `src/lib/errors.js:16`, `src/app.js:46`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `grantId` | path | unknown | yes | — | `src/routes/audit.js:54-56`, `src/routes/middleware.js:53-62` |

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/audit.js:55` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: auditor, institution_admin. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |
| 404 | NOT_FOUND | Grant not found | The Grant does not exist, or is not the caller's. | `!grant // !scope.institutionIds.includes(grant.institutionId)` | `src/services/audit.js:153` |

## GET /api/audit/integrity

- **Module:** audit
- **Access:** role auditor, institution_admin only (requireRole(…)) — `src/app.js:46`, `src/lib/errors.js:16`, `src/app.js:46`

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/audit.js:47` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: auditor, institution_admin. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |

## GET /api/audit/summary

- **Module:** audit
- **Access:** role auditor, institution_admin only (requireRole(…)). conditions: via scopeOf → currentUser → unauthorised: 401 when !user — `src/app.js:46`, `src/lib/errors.js:16`, `src/app.js:46`

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/audit.js:29` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: auditor, institution_admin. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |

## GET /api/audit/transactions/{txnRef}/verify

- **Module:** audit
- **Access:** role auditor, institution_admin only (requireRole(…)). conditions: via scopeOf → currentUser → unauthorised: 401 when !user — `src/app.js:46`, `src/lib/errors.js:16`, `src/app.js:46`

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/audit.js:51` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: auditor, institution_admin. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |
| 404 | NOT_FOUND | Transaction not found | The Transaction does not exist, or is not the caller's. | `!txn // !scope.institutionIds.includes(txn.institutionId)` | `src/services/audit.js:88` |

## GET /api/auth/me

- **Module:** auth
- **Access:** not confirmed by the code check (see below)

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/auth.js:46` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:38` |

## GET /api/health

- **Module:** health
- **Access:** not confirmed by the code check (see below)

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/public.js:19` |

## GET /api/institution/credentials

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via institutionOf → currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/institution.js:166` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: institution_admin. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |
| 404 | NOT_FOUND | Institution not found | The Institution does not exist. | `!institution` | `src/services/grants.js:37` |

## GET /api/institution/grants

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via institutionOf → currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/institution.js:85` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: institution_admin. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |
| 404 | NOT_FOUND | Institution not found | The Institution does not exist. | `!institution` | `src/services/grants.js:37` |

## GET /api/institution/grants/{grantId}

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `grantId` | path | unknown | yes | — | `src/routes/institution.js:90`, `src/routes/middleware.js:53-62` |

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/institution.js:97` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: institution_admin. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |
| 404 | NOT_FOUND | Grant not found | The Grant does not exist, or is not the caller's. | `!grant // grant.institutionId !== actor.institutionId` | `src/services/grants.js:43` |
| 404 | NOT_FOUND | Institution not found | The Institution does not exist. | `!institution` | `src/services/grants.js:37` |

## GET /api/institution/overview

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via institutionOf → currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/institution.js:39` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: institution_admin. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |
| 404 | NOT_FOUND | Institution not found | The Institution does not exist. | `!institution` | `src/services/grants.js:37` |

## GET /api/institution/reviews

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via institutionOf → currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/institution.js:139` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: institution_admin. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |
| 404 | NOT_FOUND | Institution not found | The Institution does not exist. | `!institution` | `src/services/grants.js:37` |

## GET /api/institution/students

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via institutionOf → currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/institution.js:53` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: institution_admin. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |
| 404 | NOT_FOUND | Institution not found | The Institution does not exist. | `!institution` | `src/services/grants.js:37` |

## GET /api/institution/transactions

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via institutionOf → currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/institution.js:151` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: institution_admin. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |
| 404 | NOT_FOUND | Institution not found | The Institution does not exist. | `!institution` | `src/services/grants.js:37` |

## GET /api/issuer/{institutionId}/did.json

- **Module:** issuer
- **Access:** not confirmed by the code check (see below)

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `institutionId` | path | unknown | yes | — | `src/routes/public.js:30-31` |

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/public.js:31` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 404 | NOT_FOUND | Institution {institutionId} not found | Identity() finds no institution record for the given institutionId in the store. | — | `src/vc/issuer.js:42-44`, `src/lib/errors.js:18` |
| 404 | NOT_FOUND | — | The Institution does not exist. | `!institution` | `src/vc/issuer.js:44` |

## GET /api/issuer/{institutionId}/status/1

- **Module:** issuer
- **Access:** not confirmed by the code check (see below)

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `institutionId` | path | unknown | yes | — | `src/routes/public.js:35` |

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/public.js:35` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 404 | NOT_FOUND | Institution {institutionId} not found | StatusListCredential calls identity(institutionId); if this.store.get('institutions', institutionId) returns falsy, notFound is thrown. | — | `src/vc/issuer.js:42-44`, `src/lib/errors.js:18` |
| 404 | NOT_FOUND | — | The Institution does not exist. | `!institution` | `src/vc/issuer.js:44` |

## GET /api/merchants

- **Module:** merchants
- **Access:** role auditor, institution_admin, student only (requireRole(…)) — `src/routes/public.js:49`, `src/lib/errors.js:16`, `src/routes/public.js:49`

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/public.js:50` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: student, institution_admin, auditor. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |

## GET /api/meta

- **Module:** meta
- **Access:** role auditor, institution_admin, student only (requireRole(…)) — `src/routes/public.js:38`, `src/lib/errors.js:16`, `src/routes/public.js:38`

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/public.js:39` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: student, institution_admin, auditor. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |

## GET /api/student/grants/{grantId}

- **Module:** student
- **Access:** role student only (requireRole('student')). conditions: via student → currentUser → unauthorised: 401 when !user; via student → forbidden: 403 when !record — `src/app.js:44`, `src/lib/errors.js:16`, `src/app.js:44`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `grantId` | path | unknown (validated by idParam schema, no | yes | — | `src/routes/student.js:77`, `src/routes/middleware.js:53-62` |

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/student.js:78` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: student. Or: The caller's account record does not exist. | `!roles.includes(user.role)` | `src/routes/middleware.js:31`, `src/routes/student.js:47` |
| 404 | NOT_FOUND | Grant not found | The Grant does not exist, or is not the caller's. | `!grant // grant.studentId !== actor.studentId` | `src/services/grants.js:49` |
| 404 | NOT_FOUND | Institution not found | The Institution does not exist. | `!institution` | `src/services/grants.js:37` |

## GET /api/student/overview

- **Module:** student
- **Access:** role student only (requireRole('student')). conditions: via student → currentUser → unauthorised: 401 when !user; via student → forbidden: 403 when !record — `src/app.js:44`, `src/lib/errors.js:16`, `src/app.js:44`

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/student.js:61` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: student. Or: The caller's account record does not exist. | `!roles.includes(user.role)` | `src/routes/middleware.js:31`, `src/routes/student.js:47` |
| 404 | NOT_FOUND | Institution not found | The Institution does not exist. | `!institution` | `src/services/grants.js:37` |

## POST /api/auth/login

- **Module:** auth
- **Access:** not confirmed by the code check (see below)

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `username` | body | string | yes | — | `src/routes/auth.js:29` |
| `password` | body | string | yes | — | `src/routes/auth.js:29` |
| `issueBearerToken` | body | boolean | no | Optional; if truthy, response includes token field | `src/routes/auth.js:37` |

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/auth.js:37` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 401 | UNAUTHORISED | Invalid username or password | No user found for username, or hash length mismatch, or timingSafeEqual comparison of candidate/expected password hash fails. | `!user // expected.length !== candidate.length // !timingSafeEqual(candidate, expected)` | `src/auth/auth.js:43` |
| 415 | UNSUPPORTED_MEDIA_TYPE | Requests must be sent as application/json | The request is refused when the condition in the Code column holds. | `['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')` | `src/routes/middleware.js:48` |
| 429 | TOO_MANY_REQUESTS | Too many sign-in attempts. Please wait a few minutes and try again. | An existing attempts entry for clientKey:username exists, has not expired (resetAt > now), and count >= MAX_ATTEMPTS. | `entry && entry.resetAt > now && entry.count >= MAX_ATTEMPTS` | `src/auth/auth.js:32` |

## POST /api/auth/logout

- **Module:** auth
- **Access:** not confirmed by the code check (see below)

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 204 | — | — | The request succeeds. | — | `src/routes/auth.js:42` |
| 415 | UNSUPPORTED_MEDIA_TYPE | Requests must be sent as application/json | The request is refused when the condition in the Code column holds. | `['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')` | `src/routes/middleware.js:48` |

## POST /api/dev/reset

- **Module:** dev
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via forbidden: 403 when !ctx.config.allowDemoReset — `src/app.js:47`, `src/lib/errors.js:16`, `src/app.js:47`

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/app.js:51` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30` |
| 403 | FORBIDDEN | Demo reset is disabled | Ctx.config.allowDemoReset is falsy. | `!ctx.config.allowDemoReset` | `src/app.js:48` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: institution_admin. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |
| 415 | UNSUPPORTED_MEDIA_TYPE | Requests must be sent as application/json | The request is refused when the condition in the Code column holds. | `['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')` | `src/routes/middleware.js:48` |

## POST /api/institution/credentials

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via institutionOf → currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `studentId` | body | unknown | yes | — | `src/routes/institution.js:176` |

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 201 | — | — | The request succeeds. | — | `src/routes/institution.js:181` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: institution_admin. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |
| 404 | NOT_FOUND | Institution {institutionId} not found | Issuer.identity(institutionId) finds no institution for student.institutionId. | — | `src/vc/issuer.js:87`, `src/vc/issuer.js:42-44` |
| 404 | NOT_FOUND | Institution not found | The Institution does not exist. | `!institution` | `src/services/grants.js:37` |
| 404 | NOT_FOUND | — | The Student does not exist. Or: The Institution does not exist. | `!student` | `src/vc/issuer.js:127`, `src/vc/issuer.js:44` |
| 404 | NOT_FOUND | Student not found | The Student does not exist. | `!student` | `src/routes/institution.js:178`, `src/vc/issuer.js:86` |
| 409 | CONFLICT | Cannot issue an identity credential after the course end date | Student.enrolmentUntil is set and the computed courseEnd date is at or before now. | `courseEnd && courseEnd <= now` | `src/vc/issuer.js:95` |
| 415 | UNSUPPORTED_MEDIA_TYPE | Requests must be sent as application/json | The request is refused when the condition in the Code column holds. | `['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')` | `src/routes/middleware.js:48` |

## POST /api/institution/credentials/{credentialId}/revoke

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via institutionOf → currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `credentialId` | path | unknown (validated by idParam schema, no | yes | — | `src/routes/institution.js:186` |
| `reason` | body | unknown (validated by revokeSchema, not  | yes | — | `src/routes/institution.js:189` |

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/institution.js:190` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: institution_admin. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |
| 404 | NOT_FOUND | Credential not found | The IssuedCredential does not exist. | `!credential` | `src/routes/institution.js:188`, `src/vc/issuer.js:187` |
| 404 | NOT_FOUND | Institution not found | The Institution does not exist. | `!institution` | `src/services/grants.js:37` |
| 415 | UNSUPPORTED_MEDIA_TYPE | Requests must be sent as application/json | The request is refused when the condition in the Code column holds. | `['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')` | `src/routes/middleware.js:48` |

## POST /api/institution/grants

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `req.body` | body | object | yes | — | `src/routes/institution.js:112` |

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 201 | — | — | The request succeeds. | — | `src/routes/institution.js:113` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 400 | BAD_REQUEST | Per-transaction limit cannot exceed the grant amount | Input.rules.maxTransactionPaise > input.amountPaise. | `input.rules.maxTransactionPaise > input.amountPaise` | `src/services/grants.js:75` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: institution_admin. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |
| 404 | NOT_FOUND | Institution not found | The Institution does not exist. | `!institution` | `src/services/grants.js:37` |
| 404 | NOT_FOUND | Student not found | Student not found by input.studentId, or student.institutionId does not match institution.id. | `!student // student.institutionId !== institution.id` | `src/services/grants.js:74` |
| 409 | CONFLICT | This student already has an open {programName} ({id}) | A grant already exists for this student+programName with status in OPEN_STATUSES. | — | `src/services/grants.js:76-81`, `src/lib/errors.js:19` |
| 409 | CONFLICT | — | A grant already exists for this student+programName with status in OPEN_STATUSES. | `duplicate` | `src/services/grants.js:81` |
| 415 | UNSUPPORTED_MEDIA_TYPE | Requests must be sent as application/json | The request is refused when the condition in the Code column holds. | `['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')` | `src/routes/middleware.js:48` |

## POST /api/institution/grants/{grantId}/status

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `grantId` | path | unknown | yes | validated by idParam schema via parse() | `src/routes/institution.js:126` |

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/institution.js:127` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: institution_admin. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |
| 404 | NOT_FOUND | Grant not found | The Grant does not exist, or is not the caller's. | `!grant // grant.institutionId !== actor.institutionId` | `src/services/grants.js:43` |
| 404 | NOT_FOUND | Institution not found | The Institution does not exist. | `!institution` | `src/services/grants.js:37` |
| 409 | CONFLICT | Grant is already {status.toLowerCase()} | Grant.status already equals the requested status (checked inside changeStatus -> applyStatusLocked). | — | `src/services/grants.js:383` |
| 409 | CONFLICT | — | The request is refused when the condition in the Code column holds. | `grant.status === status` | `src/services/grants.js:383` |
| 409 | CONFLICT | Only a suspended grant can be resumed | Requested status is ACTIVE but grant.status is not SUSPENDED (checked inside changeStatus -> applyStatusLocked). | `status === 'ACTIVE' && grant.status !== 'SUSPENDED'` | `src/services/grants.js:384` |
| 415 | UNSUPPORTED_MEDIA_TYPE | Requests must be sent as application/json | The request is refused when the condition in the Code column holds. | `['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')` | `src/routes/middleware.js:48` |

## POST /api/institution/students

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `dateOfBirth` | body | string | yes | must be before today (ISO date string compare) | `src/services/students.js:38` |
| `enrolmentUntil` | body | string | yes | must be >= today; used to compute courseEnd and must not be at/before now at credential issuance | `src/services/students.js:39`, `src/vc/issuer.js:94` |
| `studentId` | body | string | yes | must not already exist in 'students' collection | `src/services/students.js:40`, `src/services/students.js:43` |
| `username` | body | string | yes | must not already exist (case-insensitive) in 'users' collection | `src/services/students.js:41`, `src/services/students.js:43` |
| `email` | body | string | yes | must not already exist for same institutionId in 'students' collection | `src/services/students.js:42` |
| `password` | body | string | yes | hashed via hashPassword before storing as passwordHash | `src/services/students.js:43`, `src/auth/auth.js:52-55` |
| `givenName` | body | string | yes | used to build displayName | `src/services/students.js:52` |
| `familyName` | body | string | yes | used to build displayName | `src/services/students.js:52` |

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 201 | — | — | The request succeeds. | — | `src/routes/institution.js:77` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 400 | BAD_REQUEST | Date of birth must be in the past | Input.dateOfBirth >= today. | `input.dateOfBirth >= today` | `src/services/students.js:38` |
| 400 | BAD_REQUEST | Course end must be today or later to issue an identity credential | Input.enrolmentUntil < today. | `input.enrolmentUntil < today` | `src/services/students.js:39` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: institution_admin. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |
| 404 | NOT_FOUND | Credential not found | The IssuedCredential does not exist. | `!credential` | `src/vc/issuer.js:187` |
| 404 | NOT_FOUND | Student not found | IssueEligibilityCredential cannot find the just-inserted student record by studentId. | `!student` | `src/vc/issuer.js:86` |
| 409 | CONFLICT | Cannot issue an identity credential after the course end date | Computed courseEnd (from student.enrolmentUntil) is at or before now, inside issueEligibilityCredential. | `courseEnd && courseEnd <= now` | `src/vc/issuer.js:95` |
| 409 | CONFLICT | The student ID or username is already registered | A caught error during the registration transaction has err.code === 11000 (Mongo duplicate key), after compensating writes. | `err?.code === 11000` | `src/services/students.js:69` |
| 409 | CONFLICT | This email is already registered at your institution | A student with same institutionId and email already exists. | `this.d.store.findOne('students', { institutionId: actor.institutionId, email: input.email })` | `src/services/students.js:42` |
| 409 | CONFLICT | This login username is already taken | A user with matching username (case-insensitive) already exists. | `this.d.store.findOne('users', { username: input.username }, { collation: CASE_INSENSITIVE })` | `src/services/students.js:41` |
| 409 | CONFLICT | This student ID is already registered | A student with input.studentId already exists in store 'students'. | `this.d.store.get('students', input.studentId)` | `src/services/students.js:40` |
| 415 | UNSUPPORTED_MEDIA_TYPE | Requests must be sent as application/json | The request is refused when the condition in the Code column holds. | `['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')` | `src/routes/middleware.js:48` |

## POST /api/institution/transactions/{txnRef}/review

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `txnRef` | path | unknown (validated by idParam schema) | yes | — | `src/routes/institution.js:157` |
| `body` | body | object (validated by reviewSchema) | yes | — | `src/routes/institution.js:156` |
| `outcome` | body | string | yes | Compared against 'APPROVED'; other value(s) treated as non-approval (e.g. rejection) based on code branching, but full schema/enum not shown; APPROVED | `src/services/payments.js:196`, `src/services/payments.js:217`, `src/services/payments.js:228` |
| `note` | body | string | no | — | `src/services/payments.js:219`, `src/services/payments.js:229` |

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/institution.js:158` |
| 400 | — | — | Request body fails reviewSchema validation via parse(). | — | `src/routes/middleware.js:54-59`, `src/lib/errors.js:15` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 401 | — | — | No authenticated user present in res.locals.user (currentUser throws unauthorised). | — | `src/routes/middleware.js:37-39`, `src/lib/errors.js:16` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: institution_admin. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |
| 404 | — | — | Transaction not found or belongs to a different institution than actor's institutionId. | — | `src/services/payments.js:189`, `src/lib/errors.js:18` |
| 404 | NOT_FOUND | Transaction not found | The Transaction does not exist, or is not the caller's. | `!existing // existing.institutionId !== actor.institutionId` | `src/services/payments.js:189` |
| 409 | — | — | Transaction status (re-read after possible expiry) is not 'PENDING_REVIEW'. | — | `src/services/payments.js:194`, `src/lib/errors.js:19` |
| 409 | CONFLICT | — | The Grant is not in state ACTIVE. | `grant.status !== 'ACTIVE'` | `src/services/payments.js:198` |
| 409 | CONFLICT | The grant has expired, so this payment can only be rejected | The request is refused when the condition in the Code column holds. | `now >= Date.parse(grant.validUntil)` | `src/services/payments.js:199` |
| 409 | CONFLICT | The student's eligibility credential has been revoked, so this payment can only | The request is refused when the condition in the Code column holds. | `status === 'REVOKED'` | `src/services/payments.js:210` |
| 409 | CONFLICT | The grant balance is no longer sufficient for this payment | The request is refused when the condition in the Code column holds. | `txn.amountPaise > availablePaise(grant) + txn.amountPaise` | `src/services/payments.js:202` |
| 409 | CONFLICT | This transaction is not awaiting review | The Transaction is not in state PENDING_REVIEW. | `txn.status !== 'PENDING_REVIEW'` | `src/services/payments.js:194` |
| 415 | UNSUPPORTED_MEDIA_TYPE | Requests must be sent as application/json | The request is refused when the condition in the Code column holds. | `['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')` | `src/routes/middleware.js:48` |
| 503 | — | — | Ledger submit('RecordReview') call throws a LedgerError with code UNAVAILABLE, converted via ledgerFailure. | — | `src/services/payments.js:214-223`, `src/services/payments.js:334-338`, `src/lib/errors.js:22` |

## POST /api/student/aadhaar/sample-proof

- **Module:** student
- **Access:** role student only (requireRole('student')). conditions: via student → currentUser → unauthorised: 401 when !user; via student → forbidden: 403 when !record — `src/app.js:44`, `src/lib/errors.js:16`, `src/app.js:44`

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/student.js:102` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: student. Or: The caller's account record does not exist. | `!roles.includes(user.role)` | `src/routes/middleware.js:31`, `src/routes/student.js:47` |
| 404 | NOT_FOUND | Sample Aadhaar proofs exist only with the simulated UIDAI | The request is refused when the condition in the Code column holds. | `ctx.ovse.id !== 'SIMULATED'` | `src/routes/student.js:100` |
| 415 | UNSUPPORTED_MEDIA_TYPE | Requests must be sent as application/json | The request is refused when the condition in the Code column holds. | `['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')` | `src/routes/middleware.js:48` |

## POST /api/student/grants/{grantId}/eligibility/identity

- **Module:** student
- **Access:** role student only (requireRole('student')). conditions: via student → currentUser → unauthorised: 401 when !user; via student → forbidden: 403 when !record — `src/app.js:44`, `src/lib/errors.js:16`, `src/app.js:44`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `grantId` | path | unknown (validated by idParam schema, no | yes | Must pass idParam.safeParse via parse() | `src/routes/student.js:93` |
| `body` | body | unknown (validated by identitySchema, no | yes | Must pass identitySchema.safeParse via parse() | `src/routes/student.js:92` |
| `challengeId` | body | unknown | yes | Used to look up challenge in openChallenge; must correspond to a valid, unexpired, unused challenge for this grant/student | `src/services/grants.js:248` |
| `proof` | body | unknown | yes | Passed to checkAadhaarProof for Aadhaar offline proof verification | `src/services/grants.js:251-257` |

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/student.js:93` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: student. Or: The caller's account record does not exist. | `!roles.includes(user.role)` | `src/routes/middleware.js:31`, `src/routes/student.js:47` |
| 404 | NOT_FOUND | Grant not found | The Grant does not exist, or is not the caller's. | `!grant // grant.studentId !== actor.studentId` | `src/services/grants.js:49` |
| 404 | NOT_FOUND | Student record not found | The Student does not exist. | `!student` | `src/services/grants.js:250` |
| 409 | CONFLICT | Eligibility has already been settled for this grant | The Grant is not in state PENDING_ELIGIBILITY. | `grant.status !== 'PENDING_ELIGIBILITY'` | `src/services/grants.js:245` |
| 415 | UNSUPPORTED_MEDIA_TYPE | Requests must be sent as application/json | The request is refused when the condition in the Code column holds. | `['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')` | `src/routes/middleware.js:48` |
| 422 | CHALLENGE_INVALID | This verification request has expired or was already used. Please start again. | Challenge missing, or challenge.grantId !== grant.id, or challenge.studentId !== grant.studentId, or challenge.usedAt set, or challenge expired (Date.parse(challenge.expiresAt) <= now.getTime()). | `!challenge // challenge.grantId !== grant.id // challenge.studentId !== grant.studentId // challenge.usedAt // Date.parse(challenge.expiresAt) <= now.getTime()` | `src/services/grants.js:232` |
| 422 | CONSENT_REQUIRED | Please consent to Aadhaar offline verification to continue. | Input.aadhaarConsent is falsy. | `!input.aadhaarConsent` | `src/services/grants.js:246` |

## POST /api/student/grants/{grantId}/eligibility/request

- **Module:** student
- **Access:** role student only (requireRole('student')). conditions: via student → currentUser → unauthorised: 401 when !user; via student → forbidden: 403 when !record — `src/app.js:44`, `src/lib/errors.js:16`, `src/app.js:44`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `grantId` | path | string | yes | — | `src/routes/student.js:86` |

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/student.js:86` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: student. Or: The caller's account record does not exist. | `!roles.includes(user.role)` | `src/routes/middleware.js:31`, `src/routes/student.js:47` |
| 404 | NOT_FOUND | Grant not found | The Grant does not exist, or is not the caller's. | `!grant // grant.studentId !== actor.studentId` | `src/services/grants.js:49` |
| 404 | NOT_FOUND | Institution not found | The Institution does not exist. | `!institution` | `src/services/grants.js:37` |
| 409 | CONFLICT | Eligibility has already been settled for this grant | The Grant is not in state PENDING_ELIGIBILITY. | `grant.status !== 'PENDING_ELIGIBILITY'` | `src/services/grants.js:181` |
| 415 | UNSUPPORTED_MEDIA_TYPE | Requests must be sent as application/json | The request is refused when the condition in the Code column holds. | `['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')` | `src/routes/middleware.js:48` |

## POST /api/student/grants/{grantId}/eligibility/verify

- **Module:** student
- **Access:** role student only (requireRole('student')). conditions: via student → currentUser → unauthorised: 401 when !user; via student → forbidden: 403 when !record — `src/app.js:44`, `src/lib/errors.js:16`, `src/app.js:44`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `grantId` | path | unknown (validated by idParam schema) | yes | — | `src/routes/student.js:120` |
| `challengeId` | body | unknown (validated by verifySchema) | yes | — | `src/services/grants.js:270` |
| `consentAccepted` | body | boolean (truthy check) | yes | — | `src/services/grants.js:278` |
| `termsHash` | body | unknown (validated by verifySchema; comp | yes | — | `src/services/grants.js:280` |
| `presentation` | body | string (SD-JWT serialised presentation,  | yes | — | `src/services/grants.js:283` |

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/student.js:121` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: student. Or: The caller's account record does not exist. | `!roles.includes(user.role)` | `src/routes/middleware.js:31`, `src/routes/student.js:47` |
| 404 | NOT_FOUND | Grant not found | The Grant does not exist, or is not the caller's. | `!grant // grant.studentId !== actor.studentId` | `src/services/grants.js:49` |
| 404 | NOT_FOUND | Institution not found | The Institution does not exist. | `!institution` | `src/services/grants.js:37` |
| 409 | CONFLICT | Eligibility has already been settled for this grant | The Grant is not in state PENDING_ELIGIBILITY. | `grant.status !== 'PENDING_ELIGIBILITY'` | `src/services/grants.js:267` |
| 415 | UNSUPPORTED_MEDIA_TYPE | Requests must be sent as application/json | The request is refused when the condition in the Code column holds. | `['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')` | `src/routes/middleware.js:48` |
| 422 | CHALLENGE_INVALID | This verification request has expired or was already used. Please start again. | Challenge record already has usedAt set at the point of atomic consumption (race with a concurrent request). | `!challenge // challenge.grantId !== grant.id // challenge.studentId !== grant.studentId // challenge.usedAt // Date.parse(challenge.expiresAt) <= now.getTime()` | `src/services/grants.js:232`, `src/services/grants.js:274` |
| 422 | CONSENT_REQUIRED | Please accept the consent notice to activate the grant. | Input.consentAccepted is falsy. | `!input.consentAccepted` | `src/services/grants.js:278` |
| 422 | ELIGIBILITY_NOT_VERIFIED | Eligibility could not be verified. | Verification.verified is false after combining verifier.verify result and identity check. | `!verification.verified` | `src/services/grants.js:307` |
| 422 | TERMS_CHANGED | The consent notice has changed. Please review it again. | Input.termsHash does not equal the freshly computed terms.hash. | `input.termsHash !== terms.hash` | `src/services/grants.js:280` |

## POST /api/student/grants/{grantId}/payments

- **Module:** student
- **Access:** role student only (requireRole('student')). conditions: via student → currentUser → unauthorised: 401 when !user; via student → forbidden: 403 when !record — `src/app.js:44`, `src/lib/errors.js:16`, `src/app.js:44`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `grantId` | path | unknown (validated by idParam schema) | yes | — | `src/routes/student.js:134` |
| `body` | body | object (validated by paymentSchema) | yes | — | `src/routes/student.js:133` |

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 201 | — | — | The request succeeds. | — | `src/routes/student.js:136` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: student. Or: The caller's account record does not exist. | `!roles.includes(user.role)` | `src/routes/middleware.js:31`, `src/routes/student.js:47` |
| 404 | NOT_FOUND | Grant not found | The Grant does not exist, or is not the caller's. | `!grant // grant.studentId !== actor.studentId` | `src/services/grants.js:49` |
| 404 | NOT_FOUND | Institution not found | The Institution does not exist. | `!institution` | `src/services/grants.js:37` |
| 415 | UNSUPPORTED_MEDIA_TYPE | Requests must be sent as application/json | The request is refused when the condition in the Code column holds. | `['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')` | `src/routes/middleware.js:48` |

## POST /api/student/grants/{grantId}/payments/preview

- **Module:** student
- **Access:** role student only (requireRole('student')). conditions: via student → currentUser → unauthorised: 401 when !user; via student → forbidden: 403 when !record — `src/app.js:44`, `src/lib/errors.js:16`, `src/app.js:44`

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/student.js:128` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: student. Or: The caller's account record does not exist. | `!roles.includes(user.role)` | `src/routes/middleware.js:31`, `src/routes/student.js:47` |
| 404 | NOT_FOUND | Grant not found | The Grant does not exist, or is not the caller's. | `!grant // grant.studentId !== actor.studentId` | `src/services/grants.js:49` |
| 415 | UNSUPPORTED_MEDIA_TYPE | Requests must be sent as application/json | The request is refused when the condition in the Code column holds. | `['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')` | `src/routes/middleware.js:48` |

## POST /api/student/grants/{grantId}/withdraw-consent

- **Module:** student
- **Access:** role student only (requireRole('student')). conditions: via student → currentUser → unauthorised: 401 when !user; via student → forbidden: 403 when !record — `src/app.js:44`, `src/lib/errors.js:16`, `src/app.js:44`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `grantId` | path | unknown (validated by idParam schema, sc | yes | must pass idParam.safeParse() in parse() middleware helper | `src/routes/student.js:144`, `src/routes/middleware.js:53-62` |

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/student.js:145` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: student. Or: The caller's account record does not exist. | `!roles.includes(user.role)` | `src/routes/middleware.js:31`, `src/routes/student.js:47` |
| 404 | NOT_FOUND | Grant not found | The Grant does not exist, or is not the caller's. | `!grant // grant.studentId !== actor.studentId` | `src/services/grants.js:49` |
| 404 | NOT_FOUND | Institution not found | The Institution does not exist. | `!institution` | `src/services/grants.js:37` |
| 409 | CONFLICT | Grant is already closed/expired | Grant.status is CLOSED or EXPIRED when withdrawConsent is invoked. | — | `src/services/grants.js:346` |
| 409 | CONFLICT | — | The Grant is in state CLOSED or EXPIRED. | `grant.status === 'CLOSED' // grant.status === 'EXPIRED'` | `src/services/grants.js:346`, `src/services/grants.js:383` |
| 415 | UNSUPPORTED_MEDIA_TYPE | Requests must be sent as application/json | The request is refused when the condition in the Code column holds. | `['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')` | `src/routes/middleware.js:48` |

## POST /api/student/wallet/present

- **Module:** student
- **Access:** role student only (requireRole('student')). conditions: via student → currentUser → unauthorised: 401 when !user; via student → forbidden: 403 when !record — `src/app.js:44`, `src/lib/errors.js:16`, `src/app.js:44`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `body` | body | object | yes | validated against presentSchema via parse() | `src/routes/student.js:108` |
| `disclose` | body | array | yes | each name must be among the available claims of the found credential | `src/vc/wallet.js:94-95` |

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/student.js:114` |
| 400 | BAD_REQUEST | Credential has no claim(s): ... | Body.disclose contains claim name(s) not present in the credential's available claims. | — | `src/vc/wallet.js:93-95`, `src/lib/errors.js:15` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 400 | BAD_REQUEST | — | The request is refused when the condition in the Code column holds. | `unknown.length` | `src/vc/wallet.js:95` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: student. Or: The caller's account record does not exist. | `!roles.includes(user.role)` | `src/routes/middleware.js:31`, `src/routes/student.js:47` |
| 404 | NOT_FOUND | Credential not found in wallet | The Wallet does not exist. | `!credential` | `src/vc/wallet.js:92` |
| 404 | NOT_FOUND | Unknown verifier | Body.audience does not match ctx.verifierAudience. | `body.audience !== ctx.verifierAudience` | `src/routes/student.js:109` |
| 415 | UNSUPPORTED_MEDIA_TYPE | Requests must be sent as application/json | The request is refused when the condition in the Code column holds. | `['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')` | `src/routes/middleware.js:48` |

## PUT /api/institution/grants/{grantId}/policy

- **Module:** institution
- **Access:** role institution_admin only (requireRole('institution_admin')). conditions: via currentUser → unauthorised: 401 when !user — `src/app.js:45`, `src/lib/errors.js:16`, `src/app.js:45`

| Field | In | Type | Required | Constraints | Source |
|---|---|---|---|---|---|
| `rules` | body | object | yes | Must satisfy spendingRulesSchema (strictObject) | `src/routes/institution.js:118` |
| `rules.permittedCategories` | body | array | yes | min 1 item; must not repeat (superRefine); ONLINE_COURSE, CERTIFICATION, EXAM_FEE, BOOKS, LEARNING_RESOURCES | `src/consent/policy.js:13` |
| `rules.maxTransactionPaise` | body | integer | yes | min 100, max 1_000_000_000; must not exceed grant.amountPaise (service-level check) | `src/consent/policy.js:7`, `src/consent/policy.js:14` |
| `rules.approvalThresholdPaise` | body | integer or null | yes | nullable; if not null must be < maxTransactionPaise (superRefine) | `src/consent/policy.js:15` |
| `rules.categoryLimitsPaise` | body | object | yes | partial record keyed by category -> paise; keys must be in permittedCategories (superRefine) | `src/consent/policy.js:16` |
| `rules.approvalRequiredCategories` | body | array | yes | each entry must be in permittedCategories (superRefine) | `src/consent/policy.js:17` |
| `rules.merchantRule` | body | string | yes | VERIFIED_ONLY, REVIEW_UNVERIFIED | `src/consent/policy.js:18` |
| `rules.blockedMerchantIds` | body | array | yes | max 100 items; each matches /^[A-Za-z0-9_-]{3,64}$/ | `src/consent/policy.js:19` |
| `rules.maxTransactionsPerDay` | body | integer | yes | min 1, max 50 | `src/consent/policy.js:20` |
| `rules.riskApprovalThreshold` | body | integer | yes | min 1, max 100; must be < riskFlagThreshold (superRefine) | `src/consent/policy.js:21` |
| `rules.riskFlagThreshold` | body | integer | yes | min 1, max 100 | `src/consent/policy.js:22` |
| `grantId` | path | string | yes | must pass idParam schema via parse() | `src/routes/institution.js:119` |

| Status | Error code | Message | When | Code | Source |
|---|---|---|---|---|---|
| 200 | — | — | The request succeeds. | — | `src/routes/institution.js:120` |
| 400 | BAD_REQUEST | Request validation failed | Request body fails validation. | `!result.success` | `src/routes/middleware.js:56` |
| 400 | BAD_REQUEST | The new rules are identical to the current version | Computed policy hash equals grant.policyHash. | `hash === grant.policyHash` | `src/services/grants.js:146` |
| 400 | BAD_REQUEST | Per-transaction limit cannot exceed the grant amount | Rules.maxTransactionPaise > grant.amountPaise. | `rules.maxTransactionPaise > grant.amountPaise` | `src/services/grants.js:143` |
| 401 | UNAUTHORISED | Authentication required | Caller is not signed in. | `!user` | `src/routes/middleware.js:30`, `src/routes/middleware.js:38` |
| 403 | FORBIDDEN | You are not authorised to perform this action | Caller's role is not one of: institution_admin. | `!roles.includes(user.role)` | `src/routes/middleware.js:31` |
| 404 | NOT_FOUND | Grant not found | The Grant does not exist, or is not the caller's. | `!grant // grant.institutionId !== actor.institutionId` | `src/services/grants.js:43` |
| 404 | NOT_FOUND | Institution not found | The Institution does not exist. | `!institution` | `src/services/grants.js:37` |
| 409 | CONFLICT | Grant is closed / Grant is expired | Grant.status is 'CLOSED' or 'EXPIRED'. | — | `src/services/grants.js:142` |
| 409 | CONFLICT | — | The Grant is in state CLOSED or EXPIRED. | `grant.status === 'CLOSED' // grant.status === 'EXPIRED'` | `src/services/grants.js:142` |
| 415 | UNSUPPORTED_MEDIA_TYPE | Requests must be sent as application/json | The request is refused when the condition in the Code column holds. | `['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')` | `src/routes/middleware.js:48` |


## Not confirmed by the code check

Read from the code or by the reader, but the plain-code check could not confirm it. It is not written as a fact.

- 1 statement(s) read for 'GET /api/audit/blocks': they cite lines that are not in the code, or that do not hold what they state.
- 1 statement(s) read for 'GET /api/audit/events': they cite lines that are not in the code, or that do not hold what they state.
- 1 statement(s) read for 'GET /api/audit/grants/{grantId}': they cite lines that are not in the code, or that do not hold what they state.
- the constraints of the field 'grantId' of 'GET /api/audit/grants/{grantId}': the code that defines them was not among the lines read ('src/routes/audit.js:54-56', 'src/routes/middleware.js:53-62').
- 1 statement(s) read for 'GET /api/audit/summary': they cite lines that are not in the code, or that do not hold what they state.
- who may call 'GET /api/auth/me': it registers the guard(s) errorHandler, express.static(dist, { index: false, maxAge: '1h' }), requireJsonForMutations, authenticate(ctx.auth), express.json({ limit: '64kb', inflate: false }), helmet(), and who they let through could not be read from the code.
- 1 statement(s) read for 'GET /api/health': they cite lines that are not in the code, or that do not hold what they state.
- who may call 'GET /api/health': it registers the guard(s) errorHandler, express.static(dist, { index: false, maxAge: '1h' }), requireJsonForMutations, authenticate(ctx.auth), express.json({ limit: '64kb', inflate: false }), helmet(), and who they let through could not be read from the code.
- 1 statement(s) read for 'GET /api/institution/credentials': they cite lines that are not in the code, or that do not hold what they state.
- the constraints of the field 'grantId' of 'GET /api/institution/grants/{grantId}': the code that defines them was not among the lines read ('src/routes/institution.js:90', 'src/routes/middleware.js:53-62').
- 1 statement(s) read for 'GET /api/issuer/{institutionId}/did.json': they cite lines that are not in the code, or that do not hold what they state.
- who may call 'GET /api/issuer/{institutionId}/did.json': it registers the guard(s) errorHandler, express.static(dist, { index: false, maxAge: '1h' }), requireJsonForMutations, authenticate(ctx.auth), express.json({ limit: '64kb', inflate: false }), helmet(), and who they let through could not be read from the code.
- the constraints of the field 'institutionId' of 'GET /api/issuer/{institutionId}/did.json': the code that defines them was not among the lines read ('src/routes/public.js:30-31').
- 1 statement(s) read for 'GET /api/issuer/{institutionId}/status/1': they cite lines that are not in the code, or that do not hold what they state.
- who may call 'GET /api/issuer/{institutionId}/status/1': it registers the guard(s) errorHandler, express.static(dist, { index: false, maxAge: '1h' }), requireJsonForMutations, authenticate(ctx.auth), express.json({ limit: '64kb', inflate: false }), helmet(), and who they let through could not be read from the code.
- the constraints of the field 'institutionId' of 'GET /api/issuer/{institutionId}/status/1': the code that defines them was not among the lines read ('src/routes/public.js:35').
- when 'GET /api/merchants' answers 403: the code that decides it was not among the lines read ('src/routes/public.js:49').
- 1 statement(s) read for 'GET /api/merchants': they cite lines that are not in the code, or that do not hold what they state.
- the constraints of the field 'grantId' of 'GET /api/student/grants/{grantId}': the code that defines them was not among the lines read ('src/routes/student.js:77', 'src/routes/middleware.js:53-62').
- who may call 'POST /api/auth/login': it registers the guard(s) errorHandler, express.static(dist, { index: false, maxAge: '1h' }), requireJsonForMutations, authenticate(ctx.auth), express.json({ limit: '64kb', inflate: false }), helmet(), and who they let through could not be read from the code.
- who may call 'POST /api/auth/logout': it registers the guard(s) errorHandler, express.static(dist, { index: false, maxAge: '1h' }), requireJsonForMutations, authenticate(ctx.auth), express.json({ limit: '64kb', inflate: false }), helmet(), and who they let through could not be read from the code.
- 1 statement(s) read for 'POST /api/dev/reset': they cite lines that are not in the code, or that do not hold what they state.
- 1 statement(s) read for 'POST /api/institution/credentials': they cite lines that are not in the code, or that do not hold what they state.
- the constraints of the field 'studentId' of 'POST /api/institution/credentials': the code that defines them was not among the lines read ('src/routes/institution.js:176').
- 1 statement(s) read for 'POST /api/institution/grants': they cite lines that are not in the code, or that do not hold what they state.
- the constraints of the field 'req.body' of 'POST /api/institution/grants': the code that defines them was not among the lines read ('src/routes/institution.js:112').
- 2 statement(s) read for 'POST /api/institution/grants/{grantId}/status': they cite lines that are not in the code, or that do not hold what they state.
- 1 statement(s) read for 'POST /api/institution/students': they cite lines that are not in the code, or that do not hold what they state.
- 1 statement(s) read for 'POST /api/student/aadhaar/sample-proof': they cite lines that are not in the code, or that do not hold what they state.
- 1 statement(s) read for 'POST /api/student/grants/{grantId}/eligibility/identity': they cite lines that are not in the code, or that do not hold what they state.
- the constraints of the field 'grantId' of 'POST /api/student/grants/{grantId}/eligibility/request': the code that defines them was not among the lines read ('src/routes/student.js:86').
- 1 statement(s) read for 'POST /api/student/grants/{grantId}/eligibility/verify': they cite lines that are not in the code, or that do not hold what they state.
- 1 statement(s) read for 'POST /api/student/grants/{grantId}/payments': they cite lines that are not in the code, or that do not hold what they state.
- the constraints of the field 'body' of 'POST /api/student/grants/{grantId}/payments': the code that defines them was not among the lines read ('src/routes/student.js:133').
- 2 statement(s) read for 'POST /api/student/grants/{grantId}/withdraw-consent': they cite lines that are not in the code, or that do not hold what they state.
- 1 statement(s) read for 'PUT /api/institution/grants/{grantId}/policy': they cite lines that are not in the code, or that do not hold what they state.
