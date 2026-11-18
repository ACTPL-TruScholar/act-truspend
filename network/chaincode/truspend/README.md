<img src="../../../docs/assets/truspend-mark.svg" alt="TruSpend" width="44">

# TruSpend chaincode (`truspend`, JavaScript)

The chaincode deployed to DRUNIX (NPCI's Hyperledger Fabric 2.5-compatible platform). It records trusted credential issuers, grant entitlements, consent-policy versions, eligibility and student-consent hashes, payment decisions, approvals and utilisation. It stores no personal data.

The contract is specified in [docs/drunix-ledger.md](../../docs/drunix-ledger.md).

## Layout

| File | Purpose |
|---|---|
| `lib/core.js` | All ledger rules: validation, ABAC, state machine, queries. No Fabric dependency; works on any ChaincodeStub-compatible object. |
| `lib/validation.js` | Strict input checks (unknown or missing fields, IDs, hashes, DIDs, exact UTC timestamps, amounts) |
| `lib/errors.js` | `LedgerError` with `"<CODE>: <message>"` messages |
| `lib/contract.js` | `fabric-contract-api` contract that maps each transaction to `lib/core.js` |
| `index.js` | Exports the contract for `fabric-chaincode-node` |
| `test/` | Unit tests with an in-memory Fabric stub |
| `Dockerfile` | Chaincode-as-a-Service image |

The TruSpend API's local ledger simulator (`services/api/src/ledger/local-drunix.js`) loads `lib/core.js` directly. Local mode and DRUNIX therefore run exactly the same code.

## Functions

Write functions take one JSON string argument; queries take a plain string.

| Function | Roles (`truspend.role`) | Event |
|---|---|---|
| `RegisterIssuer`, `RevokeIssuer` | operator | `IssuerRegistered`, `IssuerRevoked` |
| `CreateGrant`, `UpdateConsentPolicy`, `UpdateGrantStatus` | operator, institution (own grants only) | `GrantCreated`, `ConsentPolicyUpdated`, `GrantStatusChanged` |
| `ActivateGrant` | operator | `GrantActivated` |
| `RecordDecision`, `RecordUtilisation` | operator | `TransactionDecided`, `UtilisationRecorded` |
| `RecordReview` | operator, institution (own grants only) | `TransactionReviewed` |
| `GetIssuer`, `GetGrant`, `GetDecision`, `ListDecisionsByGrant`, `GetGrantHistory` | operator, institution, auditor | — |

The caller's role comes from the Fabric CA certificate attributes `truspend.role` and `truspend.institutionId`. `network/truspend-network/network.sh` registers identities with these attributes.

## Test

```bash
npm test          # from this folder, or `npm test` at the repository root
```

The tests cover:
- the full lifecycle and the review flow;
- balance and validity checks;
- issuer trust;
- ABAC;
- strict input validation;
- consent versioning and status transitions;
- ordered decision listing and key history;
- events;
- deterministic state JSON;
- the contract-api wrapper.

## Deploy

On the local DRUNIX network, from the repository root:

```bash
npm run network:up       # CAs, orderer, Lite Peers, Committing Peers, Validation Services, channel
npm run network:deploy   # build this image, install on the Lite Peers, approve (both orgs), commit
```

The chaincode runs as a service (CCaaS): one container per Lite Peer, built from this folder's `Dockerfile`. After changing the code, run `npm run network:deploy` again. It rebuilds the image and restarts the containers; the chaincode definition does not change.

Every value the chaincode writes must be UTF-8 text without NUL bytes, because DRUNIX keeps world state in a SQL database. The test stub enforces this.

On another DRUNIX network (for example, a hosted DRUNIX channel):
1. Package this folder as a node chaincode: `peer lifecycle chaincode package truspend.tar.gz --path network/chaincode/truspend --lang node --label truspend_1.0`.
2. Install it on each organisation's Lite Peer. Approve and commit it through a Committing Peer, because the CLI waits for the commit event and only Committing Peers serve block events.
3. Issue client certificates with the `truspend.role` attributes.
