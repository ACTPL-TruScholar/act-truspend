# Product overview

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `fe7847e7-d7c1-4264-94d9-f1eb3cf8f1fd` on 18-12-2026. Status: Proposed._

## Purpose

- It serves 5 API surfaces (from its route mounts): /api — 6 endpoint(s): 3 public, 2 role auditor, institution_admin, student (requireRole(…)), 1 role institution_admin (requireRole('institution_admin')); /api/auth — 3 endpoint(s): 3 public; /api/student — 10 endpoint(s): 10 role student (requireRole('student')); /api/institution — 14 endpoint(s): 14 role institution_admin (requireRole('institution_admin')); /api/audit — 6 endpoint(s): 6 role auditor, institution_admin (requireRole(…)). — `src/app.js:42`, `src/app.js:43`, `src/app.js:44`

## Users and roles

- TBD (OQ-102)

## Modules

| Module | Endpoints | Business rules |
|---|---|---|
| [audit](02-modules/audit.md) | 6 | 28 |
| [auth](02-modules/auth.md) | 3 | 9 |
| [dev](02-modules/dev.md) | 1 | 7 |
| [health](02-modules/health.md) | 1 | 8 |
| [institution](02-modules/institution.md) | 14 | 56 |
| [issuer](02-modules/issuer.md) | 2 | 3 |
| [merchants](02-modules/merchants.md) | 1 | 2 |
| [meta](02-modules/meta.md) | 1 | 1 |
| [student](02-modules/student.md) | 10 | 43 |

## Current KPI numbers

- TBD (OQ-103)
