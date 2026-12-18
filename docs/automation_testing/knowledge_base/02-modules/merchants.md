# Module: merchants

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `fe7847e7-d7c1-4264-94d9-f1eb3cf8f1fd` on 18-12-2026. Status: Proposed._

- **Responsibility:** TBD (OQ-78)
- **Owner team:** TBD (OQ-15)
- **Last verified:** code at commit 781c6ab1cd3b088ba55b1ac4c4b58c44fc935149

## Interfaces

- `GET /api/merchants` (see [04-interfaces](../04-interfaces.md))

## Business rules

- TBD (OQ-76)
- **BR-112** Access restricted to roles: student, institution_admin, auditor, via requireRole middleware — `src/routes/public.js:49`
- **BR-113** Merchants are listed sorted by name ascending with case-insensitive collation — `src/services/merchants.js:13`
- TBD (OQ-77)

## User flows

- An authenticated user with an allowed role retrieves the sorted list of merchants. — `src/routes/public.js:49-51`, `src/services/merchants.js:12-14`
- As a student, institution admin, or auditor, I can list merchants so that I can see available payees across the platform. — `src/routes/public.js:49-51`

## Known issues and do-not-touch

- TBD (OQ-16)
