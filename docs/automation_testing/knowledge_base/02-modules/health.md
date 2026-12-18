# Module: health

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `fe7847e7-d7c1-4264-94d9-f1eb3cf8f1fd` on 18-12-2026. Status: Proposed._

- **Responsibility:** TBD (OQ-30)
- **Owner team:** TBD (OQ-15)
- **Last verified:** code at commit 781c6ab1cd3b088ba55b1ac4c4b58c44fc935149

## Interfaces

- `GET /api/health` (see [04-interfaces](../04-interfaces.md))

## Business rules

- **BR-045** Database reachability is determined by the store's connection ready state being exactly 1 (connected). — `src/store/store.js:46-48`
- **BR-046** If the Guardian health request fails (network error or non-ok response), the handler reports guardianAi as unreachable with a null model version rather than erroring. — `src/guardian/client.js:54-63`
- **BR-047** Ledger reachability is determined by a read-only chaincode query (GetGrantHistory against a fixed healthcheck id) that resolves true on success and false on any rejection. — `src/routes/public.js:11-17`
- TBD (OQ-27)
- **BR-048** Requests to /api/health are excluded from the request logger. — `src/app.js:25-39`
- **BR-049** The health status is 'ok' only when both the ledger and the database are reachable; otherwise it is 'degraded'. — `src/routes/public.js:19-20`
- **BR-050** Ledger reachability is determined by attempting a read-only chaincode query 'GetGrantHistory' with arg 'GRANT-HEALTHCHECK'; success yields true, any rejection yields false (errors are swallowed via .then(()=>true, ()=>false)) — `src/routes/public.js:13-16`
- **BR-051** Guardian health check fetches a health endpoint with a timeout; non-ok response or any thrown error results in reachable:false, modelVersion:null — `src/guardian/client.js:56-62`
- **BR-052** Overall status field is 'ok' only when both ledger and database are reachable; guardian reachability does not affect the top-level status field — `src/routes/public.js:20`
- TBD (OQ-28)

## User flows

- TBD (OQ-29)
- As any caller, I can check the API's health so that I can confirm the ledger, database, Guardian AI service, and payment rail are reachable without authenticating. — `src/routes/public.js:9-27`

## Known issues and do-not-touch

- TBD (OQ-16)
