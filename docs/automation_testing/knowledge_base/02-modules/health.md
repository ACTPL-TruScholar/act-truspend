# Module: health

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `e17dda4b-8bd3-4978-b348-27c5b72331b8` on 25-12-2026. Status: Proposed._

## Business rules

- **BR-033** Requests to /api/health are excluded from the structured request logger. — `src/app.js:29`
  - Tested by: SR-47 (not run)
- **BR-034** Guardian AI reachability is determined by a timed HTTP fetch to the Guardian service's /health endpoint; any non-ok response or thrown error is reported as unreachable with a null model version. — `src/guardian/client.js:54-63`
  - Tested by: SR-48 (passed)
  - Also stated as: guardian.health() fetches a health endpoint with a timeout; on non-ok response or thrown error, returns { reachable: false, modelVersion: null } instead of propagating an error.
- **BR-035** The /api/health endpoint runs with no authentication/role guard before it — it is reachable without a session. — `src/routes/public.js:9`
  - Tested by: SR-50 (not run)
- **BR-036** Status is 'ok' only when both the ledger query succeeds and the database connection is live; otherwise it is 'degraded'. — `src/routes/public.js:20`
  - Tested by: SR-51 (not run)
  - Also stated as: Overall status is 'ok' only if both ledgerReachable and databaseReachable are true; otherwise 'degraded'.

## Implementation notes

How the code is written. These are not business rules and have no BR id.

- Database reachability is determined by the store's connection readyState being 1 (connected). — `src/store/store.js:46-48`
- Ledger reachability is determined by issuing a real GetGrantHistory query against a fixed healthcheck id; any rejection is treated as unreachable rather than erroring the endpoint. — `src/routes/public.js:11-17`
- ledgerReachable is determined by attempting a read-only chaincode query ('GetGrantHistory', 'GRANT-HEALTHCHECK'); success yields true, any rejection yields false. — `src/routes/public.js:13-16`

## Not confirmed by the code check

Read from the code or by the reader, but the plain-code check could not confirm it. It is not written as a fact.

- a rule read for 'GET /api/health' ('src/store/store.js:46-48'): the rule check did not confirm it: the check answered "partly": Code checks readyState===1 via isConnected(), but cited lines don't show databaseReachable or ctx.store usage..

## Interfaces

- `GET /api/health` (see [04-interfaces](../04-interfaces.md))

## User flows

- A caller queries system health, which in turn checks the ledger, database, and Guardian AI service and reports a combined status plus payment rail name. — `src/routes/public.js:9-27`
- As any caller (public, no auth required), I can check the API's health so that I know whether the ledger, database, Guardian AI service, and payment rail are reachable. — `src/routes/public.js:9-27`

## Questions for the team

- [OQ-02](../open-questions.md#oq-02) (Team Lead): Which team owns each module?
- [OQ-03](../open-questions.md#oq-03) (Tech Lead): Which areas are fragile or must not be touched, and what debt is known?
- [OQ-06](../open-questions.md#oq-06) (PM): What is the module "health" responsible for, in one sentence?
- [OQ-25](../open-questions.md#oq-25) (PM): Although authenticate(ctx.auth) middleware runs before /api/health and parses any bearer/cookie token into res.locals.user, the handler never reads res.locals.user — is this intentional (auth is harmless no-op here) or leftover wiring?
