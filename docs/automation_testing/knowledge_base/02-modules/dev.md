# Module: dev

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `e17dda4b-8bd3-4978-b348-27c5b72331b8` on 25-12-2026. Status: Proposed._

## Business rules

- **BR-031** resetDemo only resets the ledger when it is a LocalDrunixLedger instance; a Fabric-backed ledger is left untouched, but the store is always cleared and reseeded. — `src/context.js:81-85`
  - Tested by: SR-44 (not run)
- **BR-032** Route requires role institution_admin via requireRole middleware. — `src/app.js:47`
  - Tested by: SR-127 (not run)

## Implementation notes

How the code is written. These are not business rules and have no BR id.

- A warn-level log entry 'Demo data reset' is written including the acting user's id from res.locals.user.id. — `src/app.js:50`

## Not confirmed by the code check

Read from the code or by the reader, but the plain-code check could not confirm it. It is not written as a fact.

- the rule "dev/reset-disabled-by-config": its cited lines do not hold what it says (it cites 'src/app.js:48').
- the rule "dev/reset-requires-institution-admin" ('src/routes/middleware.js:27-34'): the rule check did not confirm it: the check answered "partly": Generic role-check middleware shown, but no evidence it is applied with 'institution_admin' specifically to POST /api/dev/reset..
- a rule read for 'POST /api/dev/reset' ('src/app.js:48'): number(s) 403 not on the cited lines.
- a rule read for 'POST /api/dev/reset' ('src/app.js:49', 'src/ledger/local-drunix.js:83'): it cites lines that are not in the code.
- a question the model left open (dev/unknown-allow-demo-reset-source): Where/how is ctx.config.allowDemoReset set (default value, env var name) — not shown in the code slices provided for this endpoint?.

## Interfaces

- `POST /api/dev/reset` (see [04-interfaces](../04-interfaces.md))

## User flows

- An institution_admin triggers a full demo data reset (store cleared, local ledger reset if applicable, demo data reseeded), logged as a warning. — `src/app.js:47-52`, `src/context.js:81-85`
- As an institution_admin, I can reset the demo data so that the environment returns to a clean seeded state. — `src/app.js:47-52`

## Questions for the team

- [OQ-02](../open-questions.md#oq-02) (Team Lead): Which team owns each module?
- [OQ-03](../open-questions.md#oq-03) (Tech Lead): Which areas are fragile or must not be touched, and what debt is known?
- [OQ-05](../open-questions.md#oq-05) (PM): What is the module "dev" responsible for, in one sentence?
