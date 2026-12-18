# Module: dev

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `fe7847e7-d7c1-4264-94d9-f1eb3cf8f1fd` on 18-12-2026. Status: Proposed._

- **Responsibility:** TBD (OQ-26)
- **Owner team:** TBD (OQ-15)
- **Last verified:** code at commit 781c6ab1cd3b088ba55b1ac4c4b58c44fc935149

## Interfaces

- `POST /api/dev/reset` (see [04-interfaces](../04-interfaces.md))

## Business rules

- **BR-038** POST/PUT/PATCH/DELETE requests must be sent as application/json or they are rejected. — `src/routes/middleware.js:46-51`
- **BR-039** Resetting demo data clears the store, resets the ledger only if it is a LocalDrunixLedger instance, then reseeds demo data. — `src/context.js:81-85`
- **BR-040** The demo reset is only allowed when ctx.config.allowDemoReset is enabled; otherwise it is forbidden. — `src/app.js:48`
- TBD (OQ-24)
- **BR-041** Access to this endpoint requires the caller to have the institution_admin role, enforced by requireRole middleware. — `src/app.js:47`
- **BR-042** If ctx.config.allowDemoReset is not enabled, the request is rejected with a forbidden error before any reset occurs. — `src/app.js:48`
- **BR-043** resetDemo clears the store, resets the ledger only if it is a LocalDrunixLedger instance, then reseeds demo data. — `src/context.js:81-85`
- **BR-044** A warning is logged recording the acting user's id whenever the demo data is reset. — `src/app.js:50`

## User flows

- TBD (OQ-25)
- As an institution_admin, I can reset demo data so that the system returns to a clean seeded state for demos. — `src/app.js:47-52`

## Known issues and do-not-touch

- TBD (OQ-16)
