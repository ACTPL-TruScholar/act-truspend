# Module: audit

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `fe7847e7-d7c1-4264-94d9-f1eb3cf8f1fd` on 18-12-2026. Status: Proposed._

- **Responsibility:** TBD (OQ-14)
- **Owner team:** TBD (OQ-15)
- **Last verified:** code at commit 781c6ab1cd3b088ba55b1ac4c4b58c44fc935149

## Interfaces

- `GET /api/audit/blocks` (see [04-interfaces](../04-interfaces.md))
- `GET /api/audit/events` (see [04-interfaces](../04-interfaces.md))
- `GET /api/audit/grants/{grantId}` (see [04-interfaces](../04-interfaces.md))
- `GET /api/audit/integrity` (see [04-interfaces](../04-interfaces.md))
- `GET /api/audit/summary` (see [04-interfaces](../04-interfaces.md))
- `GET /api/audit/transactions/{txnRef}/verify` (see [04-interfaces](../04-interfaces.md))

## Business rules

- **BR-001** The blocks limit query param, if given, must be an integer between 1 and 200; defaults to 50. — `src/routes/audit.js:42-43`
- TBD (OQ-01)
- **BR-002** Event listing caps the requested limit at 500, defaulting to 200. — `src/services/audit.js:72`
- TBD (OQ-02)
- TBD (OQ-03)
- TBD (OQ-04)
- **BR-003** An institution_admin's audit scope is limited to their own institutionId; other roles' scope is the institutions sponsored under their organisation. — `src/routes/audit.js:19-24`
- TBD (OQ-05)
- TBD (OQ-06)
- TBD (OQ-07)
- **BR-004** Query object must strictly match schema { limit }; strictObject rejects any additional unknown query parameters. — `src/routes/audit.js:42`
- **BR-005** If limit is not provided, defaults to 50 via limit ?? 50. — `src/routes/audit.js:43`
- **BR-006** Events are filtered to only include those where grantId is null (public trust anchor events) or grantId is among the grants in the caller's scope. — `src/services/audit.js:70-75`
- **BR-007** Scope is determined by user role: institution_admin gets scope limited to their own institutionId; other roles (e.g. auditor) get scope of institutions sponsored by their organisation. — `src/routes/audit.js:19-24`
- **BR-008** grantsInScope finds grants whose institutionId is in the scope's institutionIds list. — `src/services/audit.js:182-184`
- **BR-009** The listEvents limit is capped: filter.limit defaults to 200 if not provided, and is capped at a maximum of 500. — `src/services/audit.js:72`
- **BR-010** In the fabric ledger implementation, listEvents queries ledgerIndex store filtering by grantId, txnRef, eventType if provided, sorted by timestamp descending, with blockHash always set to null and args always set to null. — `src/ledger/fabric.js:109-127`
- **BR-011** In the local-drunix ledger implementation, listEvents iterates blocks in reverse order, filtering by grantId, txnRef, eventType if provided, until the limit is reached. — `src/ledger/local-drunix.js:129-139`
- **BR-012** A grant is only returned if it exists and its institutionId is within the caller's scope.institutionIds. — `src/services/audit.js:152-153`
- **BR-013** scopeOf determines allowed institutionIds: institution_admin gets only their own institutionId; others get institutionIds of institutions sponsored by their organisation. — `src/routes/audit.js:19-24`
- **BR-014** policyHash check passes only if onChain.consentPolicyHash equals hashRecord(grant.policy) AND onChain.consentVersion equals grant.consentVersion. — `src/services/audit.js:163-164`
- **BR-015** utilisation check passes only if onChain.utilisedPaise equals grant.utilisedPaise. — `src/services/audit.js:169-170`
- **BR-016** status check passes only if onChain.status equals grant.status. — `src/services/audit.js:175-176`
- **BR-017** In local mode, ledger lines are read from file (or in-memory blocks if no filePath) and each block is JSON-parsed and chain-checked via checkBlock against the previous hash, starting from GENESIS_PREV_HASH. — `src/ledger/local-drunix.js:164-182`
- **BR-018** If fewer lines were read than committed in-memory blocks, verification reports blocks missing from the ledger file. — `src/ledger/local-drunix.js:183-190`
- **BR-019** If lines exist and blocks exist but the final computed hash does not match the last committed block's hash, verification reports the head block mismatch. — `src/ledger/local-drunix.js:191-193`
- TBD (OQ-08)
- **BR-020** Scope of visible institutions is determined by role: institution_admin sees only their own institutionId; other roles (e.g. auditor) see institutions where sponsorName matches the user's organisation. — `src/routes/audit.js:19-24`
- **BR-021** Transactions counted in the summary are restricted to those whose grantId belongs to a grant within scope (grantsInScope filters grants by institutionId in scope.institutionIds). — `src/services/audit.js:21-22`
- **BR-022** availablePaise is computed only for grants with status 'ACTIVE'; byCategory iterates over GRANT_CATEGORIES and computes grantedPaise using policy.categoryLimitsPaise capped by amountPaise. — `src/services/audit.js:42`, `src/services/audit.js:52`
- **BR-023** Scope of accessible transactions is determined by role: institution_admin is scoped to their own institutionId; other roles (e.g. auditor) are scoped to institutions whose sponsorName matches the user's organisation. — `src/routes/audit.js:19-24`
- **BR-024** The 'anchored' check passes only if a ledger (on-chain) record for the transaction exists. — `src/services/audit.js:96-102`
- **BR-025** If on-chain data exists, 'decisionHash' check passes only if the recomputed hash of txn.decision.record equals onChain.decisionHash. — `src/services/audit.js:103-111`
- **BR-026** If on-chain data exists, 'fields' check passes only if grantId, amountPaise, category, and decision outcome all match between on-chain and off-chain records. — `src/services/audit.js:112-117`
- **BR-027** If txn.review exists and on-chain data exists, a 'review' check compares review outcome and note hash to the ledger. — `src/services/audit.js:118-126`
- **BR-028** If txn.payment.status is SUCCESS and on-chain data exists, a 'utilisation' check compares a computed reference hash and amountPaise to the ledger's utilisation data. — `src/services/audit.js:127-138`
- TBD (OQ-10)

## User flows

- TBD (OQ-11)
- As an auditor or institution admin, I can view a grant's ledger reconciliation so that I can confirm policy, utilisation and status match the chain. — `src/routes/audit.js:54-56`, `src/services/audit.js:151-180`
- As an auditor or institution admin, I can list ledger blocks so that I can inspect the raw chain. — `src/routes/audit.js:41-44`
- As an auditor or institution admin, I can list ledger events scoped to my institutions so that I only see events relevant to my scope plus public issuer registry events. — `src/routes/audit.js:36-39`, `src/services/audit.js:70-75`
- As an auditor, I can see audit data for institutions sponsored by my organisation so that my view reflects only institutions I sponsor. — `src/routes/audit.js:19-24`
- As an auditor or institution_admin, I can verify the integrity of the off-chain ledger record so that I can confirm it has not been tampered with. — `src/routes/audit.js:46-48`, `src/services/audit.js:81-83`
- As an auditor or institution admin, I can verify a transaction's ledger integrity so that I can confirm its decision, fields, review and utilisation match the on-chain record. — `src/routes/audit.js:50-52`, `src/services/audit.js:86-148`
- As an auditor or institution_admin, I can view an audit summary scoped to my institutions so that I can monitor grants, transactions, and category usage. — `src/routes/audit.js:26-34`, `src/services/audit.js:20-68`
- TBD (OQ-12)
- As an institution_admin, I can see audit data limited to my own institution so that I cannot see other institutions' data. — `src/routes/audit.js:19-24`
- TBD (OQ-13)

## Known issues and do-not-touch

- TBD (OQ-16)
