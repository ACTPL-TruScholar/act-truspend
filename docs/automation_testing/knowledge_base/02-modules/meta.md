# Module: meta

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `fe7847e7-d7c1-4264-94d9-f1eb3cf8f1fd` on 18-12-2026. Status: Proposed._

- **Responsibility:** TBD (OQ-84)
- **Owner team:** TBD (OQ-15)
- **Last verified:** code at commit 781c6ab1cd3b088ba55b1ac4c4b58c44fc935149

## Interfaces

- `GET /api/meta` (see [04-interfaces](../04-interfaces.md))

## Business rules

- TBD (OQ-79)
- TBD (OQ-80)
- TBD (OQ-81)
- **BR-114** Access restricted to roles: student, institution_admin, auditor via requireRole middleware. — `src/routes/public.js:38`
- TBD (OQ-82)

## User flows

- TBD (OQ-83)
- As an authenticated student, institution_admin, or auditor, I can fetch platform metadata (grant categories, default spending rules, ledger/rail info) so that my client can render consistent options and limits. — `src/routes/public.js:38-47`

## Known issues and do-not-touch

- TBD (OQ-16)
