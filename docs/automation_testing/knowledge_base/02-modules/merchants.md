# Module: merchants

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `e17dda4b-8bd3-4978-b348-27c5b72331b8` on 25-12-2026. Status: Proposed._

## Business rules

- **BR-081** Merchant list is returned sorted by name, case-insensitively. — `src/services/merchants.js:12-14`
  - Tested by: SR-77 (not run)

## Implementation notes

How the code is written. These are not business rules and have no BR id.

- find() hides internal fields _id and _rev from returned records via the HIDDEN projection — `src/store/store.js:63-69`

## Not confirmed by the code check

Read from the code or by the reader, but the plain-code check could not confirm it. It is not written as a fact.

- the rule "merchants/merchants-role-restricted": its cited lines do not hold what it says (it cites 'src/routes/middleware.js:27-34').
- a rule read for 'GET /api/merchants' ('src/services/merchants.js:12-14'): number(s) 2 not on the cited lines.
- a rule read for 'GET /api/merchants' ('src/store/store.js:58-60'): the rule check did not confirm it: the check answered "partly": The method is named all(), not list(), though it does call find() with an empty filter..
- the flow "merchants/view-merchants-flow": its cited lines do not hold what it says (it cites 'src/routes/public.js:49-51').

## Interfaces

- `GET /api/merchants` (see [04-interfaces](../04-interfaces.md))

## User flows

- As a student, institution admin, or auditor, I can list all merchants so that I can see available payment destinations/categories. — `src/routes/public.js:49-51`

## Questions for the team

- [OQ-02](../open-questions.md#oq-02) (Team Lead): Which team owns each module?
- [OQ-03](../open-questions.md#oq-03) (Tech Lead): Which areas are fragile or must not be touched, and what debt is known?
- [OQ-09](../open-questions.md#oq-09) (PM): What is the module "merchants" responsible for, in one sentence?
