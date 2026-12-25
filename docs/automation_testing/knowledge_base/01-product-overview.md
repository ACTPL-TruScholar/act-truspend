# Product overview

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `e17dda4b-8bd3-4978-b348-27c5b72331b8` on 25-12-2026. Status: Proposed._

## Purpose

- It serves 5 API surfaces (from its route mounts): /api — 6 endpoint(s): 3 public, 2 role auditor, institution_admin, student (requireRole(…)), 1 role institution_admin (requireRole('institution_admin')); /api/auth — 3 endpoint(s): 3 public; /api/student — 10 endpoint(s): 10 role student (requireRole('student')); /api/institution — 14 endpoint(s): 14 role institution_admin (requireRole('institution_admin')); /api/audit — 6 endpoint(s): 6 role auditor, institution_admin (requireRole(…)). — `src/app.js:42`, `src/app.js:43`, `src/app.js:44`

## Users and roles

- `auditor` — 8 endpoint(s) its role guards let through, and every endpoint any signed-in caller may call — `src/db/models/user.js:14`
- `institution_admin` — 23 endpoint(s) its role guards let through, and every endpoint any signed-in caller may call — `src/db/models/user.js:14`
- `student` — 12 endpoint(s) its role guards let through, and every endpoint any signed-in caller may call — `src/db/models/user.js:14`

### Endpoints by role

| Role | Endpoints its role guards let through |
|---|---|
| `auditor` | 8: `GET /api/audit/blocks`, `GET /api/audit/events`, `GET /api/audit/grants/{grantId}`, `GET /api/audit/integrity`, `GET /api/audit/summary`, `GET /api/audit/transactions/{txnRef}/verify`, `GET /api/merchants`, `GET /api/meta` |
| `institution_admin` | 23: `GET /api/audit/blocks`, `GET /api/audit/events`, `GET /api/audit/grants/{grantId}`, `GET /api/audit/integrity`, `GET /api/audit/summary`, `GET /api/audit/transactions/{txnRef}/verify`, `GET /api/institution/credentials`, `GET /api/institution/grants`, `GET /api/institution/grants/{grantId}`, `GET /api/institution/overview`, `GET /api/institution/reviews`, `GET /api/institution/students` (+11 more) |
| `student` | 12: `GET /api/merchants`, `GET /api/meta`, `GET /api/student/grants/{grantId}`, `GET /api/student/overview`, `POST /api/student/aadhaar/sample-proof`, `POST /api/student/grants/{grantId}/eligibility/identity`, `POST /api/student/grants/{grantId}/eligibility/request`, `POST /api/student/grants/{grantId}/eligibility/verify`, `POST /api/student/grants/{grantId}/payments`, `POST /api/student/grants/{grantId}/payments/preview`, `POST /api/student/grants/{grantId}/withdraw-consent`, `POST /api/student/wallet/present` |

Any signed-in caller may call 0 endpoint(s); anyone may call 6.

## Modules

| Module | Endpoints | Business rules |
|---|---|---|
| [audit](02-modules/audit.md) | 6 | 25 |
| [auth](02-modules/auth.md) | 3 | 5 |
| [dev](02-modules/dev.md) | 1 | 2 |
| [health](02-modules/health.md) | 1 | 4 |
| [institution](02-modules/institution.md) | 14 | 39 |
| [issuer](02-modules/issuer.md) | 2 | 5 |
| [merchants](02-modules/merchants.md) | 1 | 1 |
| [meta](02-modules/meta.md) | 1 | 1 |
| [student](02-modules/student.md) | 10 | 32 |

## Current KPI numbers

- TBD (OQ-12)
