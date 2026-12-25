# Module: audit

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `e17dda4b-8bd3-4978-b348-27c5b72331b8` on 25-12-2026. Status: Proposed._

## Business rules

- **BR-001** The blocks listing limit must be an integer between 1 and 200, defaulting to 50 when not provided. — `src/routes/audit.js:42-43`
  - Tested by: [TC-5](../../test-cases.md#tc-5), SR-29 (passed)
- **BR-002** The events listing limit is capped at 500 regardless of the requested value. — `src/services/audit.js:70-72`
  - Tested by: SR-30 (not run)
- **BR-003** A grant's ledger can only be inspected if it belongs to an institution within the caller's scope; otherwise it is treated as not found. — `src/services/audit.js:151-153`
  - Tested by: [TC-13](../../test-cases.md#tc-13), SR-31 (passed)
  - Also stated as: Grant is only returned if it exists and its institutionId is included in the caller's scoped institutionIds, otherwise treated as not found
- **BR-004** An institution_admin's scope is limited to their own institution; other roles (e.g. auditor) are scoped to institutions sponsored by their organisation. — `src/routes/audit.js:19-24`
  - Tested by: SR-33 (not run)
  - Also stated as: If the current user's role is 'institution_admin', scope is limited to institutionIds: [user.institutionId]; otherwise scope is institutions found where sponsorName equals user.organisation.
  - Also stated as: institution_admin users are scoped to only their own institutionId; other authenticated roles (e.g. auditor) are scoped to institutions whose sponsorName matches the user's organisation
  - Also stated as: Scope of institutions is determined by user role: institution_admin sees only their own institutionId; other roles see institutions sponsored by their organisation (sponsorName matches user.organisation)
  - Also stated as: Scope is computed from current user: institution_admin role limits to their own institutionId; otherwise scope is institutions whose sponsorName matches user.organisation
- **BR-005** Available paise is only counted for grants with status ACTIVE; other grants contribute zero to availablePaise. — `src/services/audit.js:42`
  - Tested by: SR-34 (not run)
  - Also stated as: availablePaise only counts grants with status ACTIVE, computed as amountPaise - utilisedPaise - heldPaise
- **BR-006** The summary breaks down usage by each of the fixed grant categories (ONLINE_COURSE, CERTIFICATION, EXAM_FEE, BOOKS, LEARNING_RESOURCES), each with a human-readable label. — `src/domain/categories.js:1-2`
  - Tested by: SR-35 (passed)
  - Also stated as: Audit summary breaks utilisation down by every fixed grant category (ONLINE_COURSE, CERTIFICATION, EXAM_FEE, BOOKS, LEARNING_RESOURCES) with a human-readable label for each.
- **BR-007** A transaction can only be verified if it belongs to an institution within the caller's scope; otherwise it is treated as not found. — `src/services/audit.js:86-88`
  - Tested by: [TC-24](../../test-cases.md#tc-24), SR-36 (passed)
  - Also stated as: Transaction is only accessible if its institutionId is included in the caller's scope.institutionIds
- **BR-008** limit query param, if provided, must be an integer between 1 and 200 inclusive; unknown query keys are rejected due to strictObject schema — `src/routes/audit.js:42`
  - Tested by: SR-81 (passed)
- **BR-009** If limit is not provided, defaults to 50 — `src/routes/audit.js:43`
  - Tested by: [TC-5](../../test-cases.md#tc-5) (passed)
- **BR-010** Events with grantId === null are always included as public trust anchors regardless of scope. — `src/services/audit.js:73-74`
  - Tested by: SR-83 (passed)
- **BR-011** The effective limit passed to listEvents is the minimum of filter.limit (default 200 if unset) and 500. — `src/services/audit.js:72`
  - Tested by: SR-84 (passed)
- **BR-012** policyHash check passes only if onChain.consentPolicyHash equals hashRecord(grant.policy) AND onChain.consentVersion equals grant.consentVersion — `src/services/audit.js:161-165`
  - Tested by: SR-89 (partly tested)
- **BR-013** utilisation check passes only if onChain.utilisedPaise equals grant.utilisedPaise — `src/services/audit.js:166-171`
  - Tested by: SR-87 (partly tested)
- **BR-014** status check passes only if onChain.status equals grant.status — `src/services/audit.js:172-177`
  - Tested by: SR-86 (not run)
- **BR-015** verified is true only when all checks pass — `src/services/audit.js:179`
  - Tested by: SR-85 (not run)
- **BR-016** In fabric mode, up to 25 recent TransactionDecided events are re-fetched via GetDecision and compared against the indexed decisionHash; a mismatch marks the chain unverified. — `src/ledger/fabric.js:139-151`
  - Tested by: SR-92 (not run)
- **BR-017** In local mode, ledger lines (from file or in-memory blocks) are parsed as JSON and checked block-by-block against the previous hash; any parse failure or block problem marks the chain broken. — `src/ledger/local-drunix.js:164-182`
  - Tested by: SR-90 (not run)
- **BR-018** If fewer lines were read than committed blocks in memory, the integrity check reports missing committed blocks as broken. — `src/ledger/local-drunix.js:183-190`
  - Tested by: SR-93 (not run)
- **BR-019** If the final computed hash does not match the last committed block's hash, the chain is reported broken at the head. — `src/ledger/local-drunix.js:191-193`
  - Tested by: SR-91 (not run)
- **BR-020** Grants in scope are fetched by institutionId being within scope.institutionIds — `src/services/audit.js:21`, `src/services/audit.js:182-184`
  - Tested by: SR-97 (not run)
- **BR-021** Completed transactions are those with status === 'COMPLETED' — `src/services/audit.js:23`
  - Tested by: SR-96 (not run)
- **BR-022** 'anchored' check passes only if the ledger query for GetDecision returns a non-null record — `src/services/audit.js:96-102`
  - Tested by: SR-102 (not run)
- **BR-023** 'decisionHash' check (only run when onChain is present) compares recomputed hash of txn.decision.record against onChain.decisionHash — `src/services/audit.js:103-111`
  - Tested by: SR-101 (not run)
- **BR-024** 'fields' check (only run when onChain is present) compares grantId, amountPaise, category, and decision outcome between onChain and txn — `src/services/audit.js:112-117`
  - Tested by: SR-99 (passed)
- **BR-025** 'review' check runs only if txn.review exists and onChain is present; compares review outcome and note hash — `src/services/audit.js:118-126`
  - Tested by: SR-98 (partly tested)

## Implementation notes

How the code is written. These are not business rules and have no BR id.

- grantsInScope finds grants whose institutionId is in scope.institutionIds, and the resulting grant ids are used to filter events. — `src/services/audit.js:71`, `src/services/audit.js:182-184`
- listEvents (fabric implementation) queries ledgerIndex store filtered by grantId, txnRef, eventType if present, sorted by timestamp descending, limited by filter.limit or 500. — `src/ledger/fabric.js:111-114`
- listEvents (local-drunix implementation) iterates blocks in reverse, applying grantId/txnRef/eventType filters, until out.length reaches filter.limit or 500, then returns a deep clone. — `src/ledger/local-drunix.js:129-139`

## Not confirmed by the code check

Read from the code or by the reader, but the plain-code check could not confirm it. It is not written as a fact.

- the rule "audit/audit-role-restricted": its cited lines do not hold what it says (it cites 'src/routes/middleware.js:27-34').
- the rule "audit/issuer-events-public": its cited lines do not hold what it says (it cites 'src/services/audit.js:73-74').
- the rule "audit/requirerole-audit": its cited lines do not hold what it says (it cites 'src/routes/middleware.js:27-34').
- BR-006's citation of 'src/services/audit.js:43-55': the line that states the rule is not there, so that citation is not shown.
- a rule read for 'GET /api/audit/summary' ('src/services/audit.js:45-46'): the rule check did not confirm it: the line quoted for it is not a line of code of the cited lines.
- a rule read for 'GET /api/audit/transactions/{txnRef}/verify' ('src/services/audit.js:127-138'): the rule check did not confirm it: the check answered "partly": Condition checks only payment status; 'onChain is present' is not explicitly checked here, it's assumed to already exist..
- the flow "audit/audit-integrity-flow": its cited lines do not hold what it says (it cites 'src/routes/audit.js:46-48', 'src/services/audit.js:81-83').
- the flow "audit/audit-summary-flow": its cited lines do not hold what it says (it cites 'src/routes/audit.js:26-34').
- the flow "audit/inspect-grant-ledger-flow": its cited lines do not hold what it says (it cites 'src/routes/audit.js:54-56', 'src/services/audit.js:151-180').
- the flow "audit/review-events-and-blocks-flow": its cited lines do not hold what it says (it cites 'src/routes/audit.js:36-44').
- the flow "audit/verify-transaction-flow": its cited lines do not hold what it says (it cites 'src/routes/audit.js:50-52', 'src/services/audit.js:86-148').
- a question the model left open (audit/unknown-institutionid-missing-for-admin): What response occurs if an institution_admin user has no institutionId set, since scopeOf would return institutionIds: [undefined]? Not shown in the code provided..

## Interfaces

- `GET /api/audit/blocks` (see [04-interfaces](../04-interfaces.md))
- `GET /api/audit/events` (see [04-interfaces](../04-interfaces.md))
- `GET /api/audit/grants/{grantId}` (see [04-interfaces](../04-interfaces.md))
- `GET /api/audit/integrity` (see [04-interfaces](../04-interfaces.md))
- `GET /api/audit/summary` (see [04-interfaces](../04-interfaces.md))
- `GET /api/audit/transactions/{txnRef}/verify` (see [04-interfaces](../04-interfaces.md))

## User flows

- As an auditor or institution admin, I can view a grant's on-chain/off-chain ledger comparison so that I can confirm its status and utilisation are consistent. — `src/routes/audit.js:54-56`, `src/services/audit.js:151-180`
- As an auditor or institution admin, I can list recent ledger blocks so that I can inspect the raw chain activity. — `src/routes/audit.js:41-44`
- As an auditor or institution admin, I can list ledger events scoped to my institutions so that I only see events relevant to me. — `src/routes/audit.js:36-39`, `src/services/audit.js:70-75`
- As an auditor or institution admin, I can verify the integrity of the off-chain ledger record so that I can detect tampering. — `src/routes/audit.js:46-48`
- As an auditor or institution admin, I can verify a transaction's decision record against the ledger so that I can confirm it has not been tampered with. — `src/routes/audit.js:50-52`, `src/services/audit.js:86-148`
- As an auditor or institution admin, I can view a scoped financial/audit summary across institutions so that I can monitor grant usage and payment outcomes. — `src/routes/audit.js:26-34`
- As an institution admin, I can only see audit data for my own institution, while an auditor sees all institutions sponsored by their organisation. — `src/routes/audit.js:19-24`

## Questions for the team

- [OQ-01](../open-questions.md#oq-01) (PM): What is the module "audit" responsible for, in one sentence?
- [OQ-02](../open-questions.md#oq-02) (Team Lead): Which team owns each module?
- [OQ-03](../open-questions.md#oq-03) (Tech Lead): Which areas are fragile or must not be touched, and what debt is known?
- [OQ-22](../open-questions.md#oq-22) (PM): Where does an auditor's 'organisation' field come from and how is it set, to construct a test user whose scope covers specific institutions?
- [OQ-23](../open-questions.md#oq-23) (PM): The expected_behaviour lists a 401 'via scopeOf → currentUser → unauthorised' for these endpoints, but the shown scopeOf code (lines 19-24) calls currentUser(res) directly without a visible !user check — the currentUser helper's internal unauthorised throw is not in the shown slices, so its exact co
