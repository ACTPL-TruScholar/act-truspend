# Module: meta

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `e17dda4b-8bd3-4978-b348-27c5b72331b8` on 25-12-2026. Status: Proposed._

## Business rules

- **BR-082** Access restricted to roles: student, institution_admin, auditor via requireRole middleware — `src/routes/public.js:38`
  - Tested by: SR-120 (passed)

## Not confirmed by the code check

Read from the code or by the reader, but the plain-code check could not confirm it. It is not written as a fact.

- the rule "meta/meta-default-rules": its cited lines do not hold what it says (it cites 'src/consent/policy.js:55-69').
- the rule "meta/meta-requires-auth": its cited lines do not hold what it says (it cites 'src/routes/middleware.js:27-34').
- the rule "meta/meta-role-restriction" ('src/routes/middleware.js:27-34'): the rule check did not confirm it: the check answered "partly": This is a generic role-check helper; it does not show /api/meta bound to student, institution_admin, or auditor specifically..
- a rule read for 'GET /api/meta' ('src/consent/policy.js:65-67'): the rule check did not confirm it: number 60 is the value of riskFlagThreshold, which the rule does not rest on.
- the flow "meta/fetch-platform-meta": its cited lines do not hold what it says (it cites 'src/routes/public.js:38-47').

## Interfaces

- `GET /api/meta` (see [04-interfaces](../04-interfaces.md))

## User flows

- As an authenticated student, institution_admin, or auditor, I can fetch platform metadata (categories, default spending rules, ledger mode, payment rail, demo reset flag) so that my client can configure itself consistently with server-side policy. — `src/routes/public.js:38-47`

## Questions for the team

- [OQ-02](../open-questions.md#oq-02) (Team Lead): Which team owns each module?
- [OQ-03](../open-questions.md#oq-03) (Tech Lead): Which areas are fragile or must not be touched, and what debt is known?
- [OQ-10](../open-questions.md#oq-10) (PM): What is the module "meta" responsible for, in one sentence?
