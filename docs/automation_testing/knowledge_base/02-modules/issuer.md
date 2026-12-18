# Module: issuer

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `fe7847e7-d7c1-4264-94d9-f1eb3cf8f1fd` on 18-12-2026. Status: Proposed._

- **Responsibility:** TBD (OQ-75)
- **Owner team:** TBD (OQ-15)
- **Last verified:** code at commit 781c6ab1cd3b088ba55b1ac4c4b58c44fc935149

## Interfaces

- `GET /api/issuer/{institutionId}/did.json` (see [04-interfaces](../04-interfaces.md))
- `GET /api/issuer/{institutionId}/status/1` (see [04-interfaces](../04-interfaces.md))

## Business rules

- TBD (OQ-69)
- TBD (OQ-70)
- **BR-109** The status list credential is built as a BitstringStatusListCredential with statusPurpose 'revocation', signed by the institution's issuer key. — `src/vc/issuer.js:204-225`
- **BR-110** BBS key generation promises are cached per institutionId so concurrent issuance never generates competing keys. — `src/lib/keystore.js:63-64`
- TBD (OQ-71)
- **BR-111** The credentialSubject.encodedList is the gzip-compressed, base64url-encoded bitstring prefixed with 'u' (multibase). — `src/vc/status-list.js:24`
- TBD (OQ-72)
- TBD (OQ-73)

## User flows

- TBD (OQ-74)
- As a verifier (anonymous caller of the public issuer surface), I can fetch an institution's DID document so that I can validate its verifiable credentials and keys. — `src/routes/public.js:29-32`
- As a verifier (anonymous caller of the public issuer surface), I can fetch an institution's bitstring status list credential so that I can check whether a credential has been revoked. — `src/routes/public.js:34-36`

## Known issues and do-not-touch

- TBD (OQ-16)
