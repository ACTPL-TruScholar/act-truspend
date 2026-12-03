<img src="assets/truspend-mark.svg" alt="TruSpend" width="44">

# DRUNIX Ledger Contract — `truspend` chaincode

This is the interface contract for the TruSpend ledger.

- `network/chaincode/truspend`: the **JavaScript chaincode** deployed to DRUNIX (NPCI's enterprise fork of Hyperledger Fabric 2.5), as on the local network in `network/truspend-network`, which runs the official DRUNIX images.
- `services/api/src/ledger/local-drunix.js`: a hash-chained local simulator for development. It runs the same chaincode code (`network/chaincode/truspend/lib/core.js`) against an in-memory stub, so behaviour is identical.
- `network/chaincode/truspend-go`: an alternative Go implementation of the same contract. It is not deployed by default.

The API switches between the simulator and a real network with `LEDGER_MODE=local|fabric`.

## Design principles

- **No personal data on the ledger.** The ledger holds references, hashes, amounts and state changes only. Names, student IDs, credentials, payment details and free-text notes stay off-chain.
- **Pseudonymous beneficiaries.** `beneficiaryRef` is `HMAC-SHA256(pseudonymKey, "beneficiary:" + institutionId + ":" + studentId)`. The key is held off-chain by the TruSpend operator, so ledger participants cannot brute-force student IDs.
- **Integrity references.** Off-chain records (consent policy, decision record, presentation, consent terms, payment reference, review note) are anchored by their SHA-256 hash of canonical JSON (keys sorted, no whitespace).
- **Ledger time is authoritative.** Validity checks use the transaction timestamp (`stub.GetTxTimestamp()` in Fabric; server clock in the simulator), never a client-supplied time.
- **One function, one event.** Every write function emits exactly one chaincode event, named as listed below.

## Amounts and identifiers

| Field | Format |
|---|---|
| `amountPaise`, `utilisedPaise`, … | Integer paise (₹1 = 100 paise), `1 ≤ n ≤ 10^12` |
| `currency` | Always `"INR"` |
| `grantId`, `txnRef`, `institutionId`, `programRef`, `merchantId` | `^[A-Za-z0-9_-]{3,64}$` |
| `*Hash`, `beneficiaryRef` | Lowercase hex SHA-256: `^[a-f0-9]{64}$` |
| `did` | W3C DID syntax (`did:<method>:<method-specific-id>`), max 200 characters |
| `category` | `^[A-Z_]{2,40}$` (e.g. `ONLINE_COURSE`) |
| `reasonCodes` | Array of 0–20 strings matching `^[A-Z_]{2,60}$` |
| `reviewerRef` | `^[A-Za-z0-9:_-]{1,128}$` |
| Timestamps | Exactly `YYYY-MM-DDTHH:MM:SS.sssZ` (UTC, milliseconds, as JavaScript's `toISOString()` produces), e.g. `2026-10-05T10:30:00.000Z`. Ledger time is truncated to milliseconds. |
| `publicKeyJwk` | `{ "kty": "OKP", "crv": "Ed25519", "x": "<base64url, 43 chars>" }` |

## Access control (ABAC)

The caller's role comes from the client certificate attribute `truspend.role` (Fabric CA attribute). Institution callers also carry `truspend.institutionId`.

| Role | Can call |
|---|---|
| `operator` (TruSpend platform) | All write functions, for any institution |
| `institution` | `CreateGrant`, `UpdateConsentPolicy`, `RecordReview`, `UpdateGrantStatus`, only for grants whose `institutionId` equals their `truspend.institutionId` |
| `auditor` (sponsor, regulator) | Query functions only |

Query functions are open to all three roles. Callers without a recognised role are denied. In the local simulator the API acts as `{ mspId: "TruSpendMSP", role: "operator" }`.

## World state

### Issuer — key `ISSUER~{did}`

```json
{
  "docType": "issuer",
  "did": "did:web:dit.demo.truspend.local",
  "name": "Demo Institute of Technology",
  "publicKeyJwk": { "kty": "OKP", "crv": "Ed25519", "x": "..." },
  "status": "ACTIVE",
  "registeredBy": "operator",
  "registeredAt": "2026-10-05T10:30:00.000Z",
  "updatedAt": "2026-10-05T10:30:00.000Z"
}
```

### Grant — key `GRANT~{grantId}`

```json
{
  "docType": "grant",
  "grantId": "GRANT-7F3K2Q9M",
  "programRef": "LEARNING-GRANT-2026",
  "institutionId": "INST-DIT",
  "beneficiaryRef": "<64 hex>",
  "amountPaise": 1000000,
  "currency": "INR",
  "validFrom": "2026-10-05T00:00:00.000Z",
  "validUntil": "2027-04-05T00:00:00.000Z",
  "status": "PENDING_ELIGIBILITY",
  "consentVersion": 1,
  "consentPolicyHash": "<64 hex>",
  "eligibility": null,
  "studentConsent": null,
  "utilisedPaise": 0,
  "createdBy": "operator",
  "createdAt": "2026-10-05T10:30:00.000Z",
  "updatedAt": "2026-10-05T10:30:00.000Z"
}
```

After activation:

```json
"eligibility":    { "presentationHash": "<64 hex>", "issuerDid": "did:web:...", "verifiedAt": "<ts>" },
"studentConsent": { "termsHash": "<64 hex>", "acceptedAt": "<ts>" }
```

`status` is one of `PENDING_ELIGIBILITY`, `ACTIVE`, `SUSPENDED`, `CLOSED`, `EXPIRED`.
The available on-chain balance is `amountPaise - utilisedPaise`. Off-chain review holds are not recorded on-chain.

### Decision — key `DECISION~{txnRef}`

```json
{
  "docType": "decision",
  "txnRef": "TXN-4H8W2K1P",
  "grantId": "GRANT-7F3K2Q9M",
  "amountPaise": 200000,
  "category": "ONLINE_COURSE",
  "merchantId": "MER-LEARNSPHERE",
  "decision": "APPROVED",
  "riskScore": 12,
  "reasonCodes": ["CATEGORY_PERMITTED", "WITHIN_LIMITS"],
  "decisionHash": "<64 hex>",
  "decidedAt": "<ts>",
  "review": null,
  "utilisation": null
}
```

- `decision` is one of `APPROVED`, `FLAGGED`, `APPROVAL_REQUIRED`, `REJECTED`.
- `riskScore` is an integer 0–100, or `null` when AI-Powered Risk Intelligence was unavailable.
- `merchantId` is the merchant-registry ID, or `UNREGISTERED`.
- `review` after `RecordReview`: `{ "outcome": "APPROVED" | "REJECTED", "reviewerRef": "...", "noteHash": "<64 hex>", "reviewedAt": "<ts>" }`.
- `utilisation` after `RecordUtilisation`: `{ "paymentRefHash": "<64 hex>", "amountPaise": 200000, "balanceAfterPaise": 800000, "recordedAt": "<ts>" }`.

### Index — composite key `decision~grant` with attributes `[grantId, txnRef]`

The value is `{}`; the entry carries no data. It is used by `ListDecisionsByGrant`.

DRUNIX's SQL state database (YugabyteDB) stores values as UTF-8 text, so **every state value must be valid UTF-8 with no NUL byte**. The single `0x00` byte that Fabric samples use for index entries would make the committing peer fail the block. The unit-test stub and the local simulator both reject such values.

## Write functions

Every write function takes **one argument: a JSON string** and returns the updated document as JSON. Errors are returned as `"<CODE>: <message>"` with one of these codes:

`INVALID_ARGUMENT`, `ACCESS_DENIED`, `ALREADY_EXISTS`, `NOT_FOUND`, `INVALID_STATE`, `GRANT_EXPIRED`, `INSUFFICIENT_BALANCE`, `ISSUER_NOT_TRUSTED`.

Validation failures on any field use `INVALID_ARGUMENT`. Unknown, duplicate or wrong-case fields are rejected. Nullable fields (`riskScore`) must be present, even when `null`. Unexpected internal ledger errors are reported as `INVALID_STATE`.

### `RegisterIssuer`

Input: `{ "did", "name", "publicKeyJwk", "bbsPublicKeyMultibase" }` · Roles: operator · Event: `IssuerRegistered`

- `name`: 1–200 characters.
- `bbsPublicKeyMultibase`: BLS12-381 G2 public Multikey (`zUC7…`), or `null` for an issuer without BBS credentials. The Ed25519 JWK continues to verify signed status lists and legacy credentials.
- If the issuer exists with status `ACTIVE`, the call fails with `ALREADY_EXISTS`.
- Creates the issuer with status `ACTIVE`.

### `RevokeIssuer`

Input: `{ "did", "reason" }` · Roles: operator · Event: `IssuerRevoked`

- `reason`: 1–200 characters. Issuer must exist (`NOT_FOUND`) and be `ACTIVE` (`INVALID_STATE`).
- Sets status `REVOKED`.

### `CreateGrant`

Input: `{ "grantId", "programRef", "institutionId", "beneficiaryRef", "amountPaise", "currency", "validFrom", "validUntil", "consentPolicyHash" }` · Roles: operator, institution (own) · Event: `GrantCreated`

- `validUntil` must be after `validFrom`.
- Fails with `ALREADY_EXISTS` if `grantId` exists.
- Creates the grant with `status = PENDING_ELIGIBILITY`, `consentVersion = 1`, `utilisedPaise = 0`, `createdBy = <role>`.

### `UpdateConsentPolicy`

Input: `{ "grantId", "consentVersion", "consentPolicyHash" }` · Roles: operator, institution (own) · Event: `ConsentPolicyUpdated`

- `consentVersion` must equal current `consentVersion + 1` (`INVALID_STATE` otherwise).
- Grant must not be `CLOSED` or `EXPIRED` (`INVALID_STATE`).

### `ActivateGrant`

Input: `{ "grantId", "presentationHash", "issuerDid", "termsHash", "identityCheck" }` · Roles: operator · Event: `GrantActivated`

`identityCheck` is the outcome of the beneficiary's Aadhaar offline verification (OVSE): exactly `{ "method": "AADHAAR_OVSE", "provider": "SIMULATED" | "UIDAI", "resultHash", "verifiedAt" }`. It carries no Aadhaar number, name or date of birth (`INVALID_ARGUMENT` for any other field).

- Grant status must be `PENDING_ELIGIBILITY` (`INVALID_STATE`).
- Issuer `issuerDid` must exist and be `ACTIVE` (`ISSUER_NOT_TRUSTED`).
- Ledger time must be before `validUntil` (`GRANT_EXPIRED`).
- Sets `eligibility = { presentationHash, issuerDid, identityCheck, verifiedAt: <ledger time> }`, `studentConsent = { termsHash, acceptedAt: <ledger time> }`, `status = ACTIVE`.

### `RecordDecision`

Input: `{ "txnRef", "grantId", "amountPaise", "category", "merchantId", "decision", "riskScore", "reasonCodes", "decisionHash" }` · Roles: operator · Event: `TransactionDecided`

- Grant must exist (`NOT_FOUND`); `txnRef` must be new (`ALREADY_EXISTS`).
- If `decision` is `APPROVED`: the grant must be `ACTIVE` (`INVALID_STATE`), ledger time must be within `[validFrom, validUntil)` (`GRANT_EXPIRED`), and `amountPaise ≤ amountPaise(grant) - utilisedPaise` (`INSUFFICIENT_BALANCE`).
- Other decisions are recorded regardless of grant state, so rejected attempts remain auditable.
- Writes the decision and the `decision~grant` index entry.

### `RecordReview`

Input: `{ "txnRef", "outcome", "reviewerRef", "noteHash" }` · Roles: operator, institution (own grant) · Event: `TransactionReviewed`

- Decision must exist (`NOT_FOUND`), have `decision` `FLAGGED` or `APPROVAL_REQUIRED`, and `review == null` (`INVALID_STATE`).
- If `outcome` is `APPROVED`, the same grant checks as an `APPROVED` decision apply (active, within validity, sufficient balance).
- Sets `review`.

### `RecordUtilisation`

Input: `{ "txnRef", "paymentRefHash" }` · Roles: operator · Event: `UtilisationRecorded`

- Decision must exist (`NOT_FOUND`) and be effectively approved: `decision == APPROVED`, or `review.outcome == APPROVED` (`INVALID_STATE`).
- `utilisation` must be `null` (`ALREADY_EXISTS`).
- Grant must be `ACTIVE` (`INVALID_STATE`), and ledger time before `validUntil` (`GRANT_EXPIRED`).
- `decision.amountPaise ≤ grant.amountPaise - grant.utilisedPaise` (`INSUFFICIENT_BALANCE`).
- Increments `grant.utilisedPaise`, sets `decision.utilisation` with `balanceAfterPaise`. Returns `{ "decision": {...}, "grant": {...} }`.

### `UpdateGrantStatus`

Input: `{ "grantId", "status", "reason" }` · Roles: operator, institution (own) · Event: `GrantStatusChanged`

- `reason`: 1–200 characters, no personal data.
- Allowed transitions (anything else is `INVALID_STATE`):

| From | To |
|---|---|
| `ACTIVE` | `SUSPENDED`, `CLOSED`, `EXPIRED` |
| `SUSPENDED` | `ACTIVE`, `CLOSED`, `EXPIRED` |
| `PENDING_ELIGIBILITY` | `CLOSED`, `EXPIRED` |

- `EXPIRED` is only allowed when ledger time ≥ `validUntil` (`INVALID_STATE`).
- `SUSPENDED → ACTIVE` requires ledger time before `validUntil` (`GRANT_EXPIRED`).

## Query functions

| Function | Args | Returns |
|---|---|---|
| `GetIssuer` | `did` | Issuer, or `NOT_FOUND` |
| `GetGrant` | `grantId` | Grant, or `NOT_FOUND` |
| `GetDecision` | `txnRef` | Decision, or `NOT_FOUND` |
| `ListDecisionsByGrant` | `grantId` | Array of decisions, sorted by `txnRef` (empty array if none) |
| `GetGrantHistory` | `grantId` | Array of `{ "txId", "timestamp", "isDelete", "value" }` from key history |

Query arguments are plain strings, not JSON, and are format-checked (`INVALID_ARGUMENT`). `ListDecisionsByGrant` and `GetGrantHistory` return `[]` for an unknown grant. History is newest first (Fabric 2.x order).

## Events

The event payload is JSON: `{ "eventType": "<name>", "txId": "<tx id>", "timestamp": "<ledger time>", "data": <the updated document> }`.

| Event | Emitted by |
|---|---|
| `IssuerRegistered` | `RegisterIssuer` |
| `IssuerRevoked` | `RevokeIssuer` |
| `GrantCreated` | `CreateGrant` |
| `ConsentPolicyUpdated` | `UpdateConsentPolicy` |
| `GrantActivated` | `ActivateGrant` |
| `TransactionDecided` | `RecordDecision` |
| `TransactionReviewed` | `RecordReview` |
| `UtilisationRecorded` | `RecordUtilisation` (`data` is `{ decision, grant }`) |
| `GrantStatusChanged` | `UpdateGrantStatus` |

## Local simulator block format

The simulator appends one block per transaction to `services/api/.data/ledger.jsonl`:

```json
{
  "blockNumber": 3,
  "timestamp": "<ts>",
  "prevHash": "<64 hex of previous block, or 64 zeros>",
  "tx": {
    "txId": "<64 hex>",
    "fn": "CreateGrant",
    "args": { "...": "..." },
    "creator": { "mspId": "TruSpendMSP", "role": "operator" },
    "event": { "eventType": "GrantCreated", "txId": "...", "timestamp": "...", "data": { } },
    "endorsement": { "mspId": "TruSpendMSP", "publicKeyJwk": { }, "signature": "<base64url Ed25519 over the SHA-256 of the canonical tx without `endorsement`>" }
  },
  "dataHash": "<sha256 of canonical tx>",
  "hash": "<sha256 of canonical { blockNumber, timestamp, prevHash, dataHash }>"
}
```

Integrity verification recomputes every `dataHash`, `hash` and `prevHash` link and checks each endorsement signature. Any edit to the file breaks the chain at the edited block.
