# Module: issuer

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `e17dda4b-8bd3-4978-b348-27c5b72331b8` on 25-12-2026. Status: Proposed._

## Business rules

- **BR-076** The institutionId path param is parsed/validated before use; a malformed id is rejected. — `src/routes/public.js:31`, `src/routes/public.js:35`
  - Tested by: [TC-61](../../test-cases.md#tc-61), [TC-64](../../test-cases.md#tc-64), SR-74 (passed)
- **BR-077** The status list credential is returned as a vc+jwt content type, not JSON. — `src/routes/public.js:35`
  - Tested by: [TC-64](../../test-cases.md#tc-64), SR-75 (passed)
- **BR-078** encodeList produces the multibase base64url ('u' prefix) GZIP-compressed form of the bitstring used as encodedList in the credentialSubject. — `src/vc/status-list.js:24`
  - Tested by: SR-118 (not run)
- **BR-079** The returned credential is a signed JWT with header {typ: 'vc+jwt', kid: issuer.kid} and payload containing a BitstringStatusListCredential with statusPurpose 'revocation', signed using the institution's issuer key. — `src/vc/issuer.js:208-223`
  - Tested by: SR-119 (passed)
- **BR-080** signJwt always signs using algorithm EdDSA, constructing header.alg = 'EdDSA' regardless of input header. — `src/lib/jws.js:5-9`
  - Tested by: SR-117 (not run)

## Implementation notes

How the code is written. These are not business rules and have no BR id.

- BBS key generation promises are cached per institutionId so concurrent issuance never generates competing keys. — `src/lib/keystore.js:63-64`

## Not confirmed by the code check

Read from the code or by the reader, but the plain-code check could not confirm it. It is not written as a fact.

- the rule "issuer/bbs-key-attestation": its cited lines do not hold what it says (it cites 'src/vc/issuer.js:65-68').
- the rule "issuer/issuer-endpoints-public": its cited lines do not hold what it says (it cites 'src/routes/public.js:29-30').
- a rule read for 'GET /api/issuer/{institutionId}/did.json' ('src/vc/issuer.js:65-67'): the rule check did not confirm it: the line quoted for it is not a line of code of the cited lines.
- a rule read for 'GET /api/issuer/{institutionId}/status/1' ('src/vc/issuer.js:234-251'): number(s) 1 not on the cited lines.
- a rule read for 'GET /api/issuer/{institutionId}/status/1' ('src/vc/status-list.js:8-10'): number(s) 16 not on the cited lines.
- the story "issuer/verifier-fetch-did": its cited lines do not hold what it says (it cites 'src/routes/public.js:29-32').
- the flow "issuer/verifier-resolves-issuer": its cited lines do not hold what it says (it cites 'src/routes/public.js:30-36').

## Interfaces

- `GET /api/issuer/{institutionId}/did.json` (see [04-interfaces](../04-interfaces.md))
- `GET /api/issuer/{institutionId}/status/1` (see [04-interfaces](../04-interfaces.md))

## User flows

- As a verifier (public, unauthenticated caller of /api), I can fetch an institution's status list credential so that I can check whether a credential has been revoked. — `src/routes/public.js:34-36`

## Questions for the team

- [OQ-02](../open-questions.md#oq-02) (Team Lead): Which team owns each module?
- [OQ-03](../open-questions.md#oq-03) (Tech Lead): Which areas are fragile or must not be touched, and what debt is known?
- [OQ-08](../open-questions.md#oq-08) (PM): What is the module "issuer" responsible for, in one sentence?
