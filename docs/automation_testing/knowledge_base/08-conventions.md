# Conventions

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `e17dda4b-8bd3-4978-b348-27c5b72331b8` on 25-12-2026. Status: Proposed._

## What the code shows

| Topic | Convention | Source |
|---|---|---|
| Error shape | An error answers with a JSON body of the shape '{ error: { code, message, details } }'. | `src/routes/middleware.js:84` |
| Auth scheme | The caller sends a token in the Authorization header. | `src/routes/middleware.js:19` |
| Id formats | 12 model(s) keep their own 'id' field, of type String (Challenge, ConsentVersion, Grant, Institution, IssuedCredential, LedgerIndexEntry …); the others use the database's own '_id'. | `src/db/models/challenge.js:8`, `src/db/models/consent-version.js:8`, `src/db/models/grant.js:72` |
| Id formats | New ids are made with 'randomUUID()'. | `src/vc/issuer.js:97`, `src/vc/issuer.js:135` |
| Pagination | Lists take the query field(s) 'limit' on 2 endpoint(s) (GET /api/audit/blocks, GET /api/audit/events). | `src/routes/audit.js:42`, `src/routes/audit.js:37` |
| Date format | Times are written as ISO 8601 text ('toISOString()'). | `src/auth/auth.js:49`, `src/guardian/features.js:21` |

- TBD (OQ-20)
