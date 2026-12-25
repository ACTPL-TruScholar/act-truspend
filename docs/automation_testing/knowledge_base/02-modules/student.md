# Module: student

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `e17dda4b-8bd3-4978-b348-27c5b72331b8` on 25-12-2026. Status: Proposed._

## Business rules

- **BR-083** A verification challenge may be consumed only once; reuse is rejected. — `src/services/grants.js:272-276`
  - Tested by: [TC-183](../../test-cases.md#tc-183), SR-153 (not run)
- **BR-084** Eligibility verification can only be performed once per grant, while it is still PENDING_ELIGIBILITY. — `src/services/grants.js:267`
  - Tested by: [TC-181](../../test-cases.md#tc-181), SR-156 (passed)
- **BR-085** A grant is only activated when both the credential presentation verifies and the Aadhaar identity check passed. — `src/services/grants.js:304-308`
  - Tested by: [TC-187](../../test-cases.md#tc-187), SR-157 (not run)
- **BR-086** Eligibility verification requires the student to accept consent and to echo the current terms hash, else it is rejected. — `src/services/grants.js:278-280`
  - Tested by: [TC-184](../../test-cases.md#tc-184), [TC-185](../../test-cases.md#tc-185), SR-158 (failed)
- **BR-087** A student can only fetch a grant that belongs to them; otherwise it is treated as not found. — `src/services/grants.js:47-51`
  - Tested by: [TC-75](../../test-cases.md#tc-75), [TC-162](../../test-cases.md#tc-162), [TC-172](../../test-cases.md#tc-172), [TC-180](../../test-cases.md#tc-180), [TC-193](../../test-cases.md#tc-193), [TC-202](../../test-cases.md#tc-202), [TC-208](../../test-cases.md#tc-208), SR-159 (passed)
  - Also stated as: A grant is only returned if grant.studentId matches the requesting user's studentId; otherwise treated as not found.
- **BR-088** If the ledger refuses an approved payment for balance/expiry/state reasons, the payment is recorded as rejected instead of failing outright. — `src/services/payments.js:134-148`
  - Tested by: SR-160 (not run)
  - Also stated as: The ledger is authoritative: if it refuses an APPROVED decision with a known recoverable code (INSUFFICIENT_BALANCE, GRANT_EXPIRED, INVALID_STATE), the payment is re-recorded as REJECTED instead of failing the request.
- **BR-089** The authenticated user must have a linked, existing student record, or access is forbidden. — `src/routes/student.js:44-49`
  - Tested by: [TC-73](../../test-cases.md#tc-73), [TC-80](../../test-cases.md#tc-80), [TC-154](../../test-cases.md#tc-154), [TC-160](../../test-cases.md#tc-160), [TC-170](../../test-cases.md#tc-170), [TC-178](../../test-cases.md#tc-178), [TC-191](../../test-cases.md#tc-191), [TC-199](../../test-cases.md#tc-199), [TC-206](../../test-cases.md#tc-206), [TC-216](../../test-cases.md#tc-216), SR-163 (passed)
  - Also stated as: The requesting user must have a studentId linked to an existing student record, else forbidden.
- **BR-090** Only authenticated users with the student role may call these endpoints; the caller must also have a linked, existing student record. — `src/routes/student.js:44-49`
  - Tested by: [TC-73](../../test-cases.md#tc-73), [TC-80](../../test-cases.md#tc-80), [TC-154](../../test-cases.md#tc-154), [TC-160](../../test-cases.md#tc-160), [TC-170](../../test-cases.md#tc-170), [TC-178](../../test-cases.md#tc-178), [TC-191](../../test-cases.md#tc-191), [TC-199](../../test-cases.md#tc-199), [TC-206](../../test-cases.md#tc-206), [TC-216](../../test-cases.md#tc-216), SR-164 (passed)
- **BR-091** Wallet credentials in the overview are enriched with an issued-credential status, defaulting to UNKNOWN when not found. — `src/routes/student.js:56-59`
  - Tested by: SR-166 (passed)
  - Also stated as: Credential status defaults to 'UNKNOWN' when no matching issuedCredentials record is found in the store
- **BR-092** A presentation request is rejected unless the requested audience matches the configured verifier audience. — `src/routes/student.js:109`
  - Tested by: [TC-218](../../test-cases.md#tc-218), SR-167 (passed)
- **BR-093** Disclosure of claims not present on the credential is rejected. — `src/vc/wallet.js:94-95`
  - Tested by: [TC-220](../../test-cases.md#tc-220), SR-168 (passed)
- **BR-094** Withdrawing consent on a grant still PENDING_ELIGIBILITY is recorded as a decline rather than a withdrawal. — `src/services/grants.js:347-351`
  - Tested by: SR-169 (passed)
- **BR-095** Consent cannot be withdrawn on a grant that is already CLOSED or EXPIRED. — `src/services/grants.js:346`
  - Tested by: [TC-209](../../test-cases.md#tc-209), SR-170 (passed)
- **BR-096** revokedAt and revocationReason default to null when the issued credential record lacks these fields or does not exist — `src/routes/student.js:58`
  - Tested by: SR-121 (passed)
- **BR-097** grantView computes daysRemaining as max(0, ceil((validUntil - now) / DAY_MS)) — `src/services/views.js:21`
  - Tested by: SR-122 (not run)
- **BR-098** Eligibility identity verification can only proceed while grant.status is 'PENDING_ELIGIBILITY'. — `src/services/grants.js:245`
  - Tested by: [TC-163](../../test-cases.md#tc-163) (not run)
- **BR-099** Aadhaar consent (input.aadhaarConsent) must be given before verification proceeds. — `src/services/grants.js:246`
  - Tested by: [TC-164](../../test-cases.md#tc-164) (not run)
- **BR-100** The referenced challenge must exist, belong to the same grant and student, not be used, and not be expired. — `src/services/grants.js:223-235`
  - Tested by: [TC-165](../../test-cases.md#tc-165), [TC-182](../../test-cases.md#tc-182) (passed)
- **BR-101** The Aadhaar proof is checked for a valid UIDAI signature, recency (within MAX_PROOF_AGE_HOURS), matching name, and matching date of birth against the student record; subsequent checks only run if signature verification passed. — `src/identity/aadhaar-ovse.js:95-111`
  - Tested by: SR-136 (not run)
- **BR-102** Overall 'passed' is true only if every individual check passed. — `src/identity/aadhaar-ovse.js:113`
  - Tested by: SR-135 (not run)
- **BR-103** Eligibility can only be verified while the grant is in PENDING_ELIGIBILITY status. — `src/services/grants.js:267`
  - Tested by: [TC-181](../../test-cases.md#tc-181) (passed)
- **BR-104** On successful verification, an ActivateGrant transaction is submitted to the ledger before the grant record is updated. — `src/services/grants.js:310-316`
  - Tested by: SR-137 (not run)
- **BR-105** AI-Powered Risk Intelligence is consulted only when the consent rules do not already contain a REJECT effect. — `src/services/payments.js:64-67`
  - Tested by: SR-139 (not run)
  - Also stated as: AI-Powered Risk Intelligence (guardian) is only consulted when no consent REJECT reason exists; rejections from consent rules are final.
- **BR-106** Grant must be ACTIVE, within validFrom/validUntil window; otherwise a REJECT consent reason is produced. — `src/consent/engine.js:22-35`
  - Tested by: SR-145 (not run)
- **BR-107** Eligibility credential status REVOKED causes REJECT; UNKNOWN causes an APPROVAL reason requiring institutional approval; otherwise PASS. — `src/consent/engine.js:38-44`
  - Tested by: SR-146 (not run)
- **BR-108** Category must be in policy.permittedCategories and merchant category must match, otherwise REJECT. — `src/consent/engine.js:47-57`
  - Tested by: SR-141 (not run)
- **BR-109** Merchant blocked list causes REJECT; verified merchants PASS; unverified merchants may REJECT (VERIFIED_ONLY) or require APPROVAL. — `src/consent/engine.js:60-71`
  - Tested by: SR-143 (not run)
- **BR-110** Amount must not exceed per-transaction limit, available grant balance, category limit, or daily transaction count, else REJECT. — `src/consent/engine.js:74-106`
  - Tested by: SR-144 (not run)
- **BR-111** Amounts above approvalThresholdPaise or categories requiring approval add an APPROVAL reason. — `src/consent/engine.js:109-114`
  - Tested by: SR-147 (not run)
- **BR-112** If risk assessment is null or unavailable, an APPROVAL reason 'RISK_ASSESSMENT_UNAVAILABLE' is added, not an automatic approval. — `src/decision/engine.js:14-20`
  - Tested by: SR-140 (not run)
- **BR-113** If the credential has a verifiableCredential (BBS format), a BBS-derived selective disclosure credential is produced along with a holder binding JWT, and the result is returned as a JSON string with format 'bbs-2023'. — `src/vc/wallet.js:96-103`
  - Tested by: SR-149 (not run)
- **BR-114** Otherwise, the credential is treated as an SD-JWT and presentSdJwt is used to produce a compact SD-JWT presentation bound to the given nonce/audience. — `src/vc/wallet.js:104-108`
  - Tested by: SR-150 (not run)

## Implementation notes

How the code is written. These are not business rules and have no BR id.

- ensureWallet creates a new wallet with a generated Ed25519 key and did:jwk if none exists for the student, handling a race via unique index violation (code 11000) by re-fetching — `src/vc/wallet.js:22-39`
- The whole operation runs inside a mutex keyed by grantId, serializing concurrent requests for the same grant. — `src/services/grants.js:243`
- verifyEligibility executes under a per-grantId mutex, serialising concurrent verification attempts for the same grant. — `src/services/grants.js:265`
- The status transition and update are serialized per-grantId via a mutex (this.d.mutex.run(grantId, ...)). — `src/services/grants.js:344`

## Not confirmed by the code check

Read from the code or by the reader, but the plain-code check could not confirm it. It is not written as a fact.

- the rule "student/consent-required-for-identity": its cited lines do not hold what it says (it cites 'src/services/grants.js:246').
- the rule "student/eligibility-must-be-pending": its cited lines do not hold what it says (it cites 'src/services/grants.js:179-181', 'src/services/grants.js:244-245').
- the rule "student/proof-freshness-window": its cited lines do not hold what it says (it cites 'src/identity/aadhaar-ovse.js:19-23').
- the rule "student/sample-proof-simulated-only": its cited lines do not hold what it says (it cites 'src/routes/student.js:100').
- the rule "student/student-record-required": its cited lines do not hold what it says (it cites 'src/routes/student.js:44-49').
- BR-090's citation of 'src/routes/middleware.js:27-34': the line that states the rule is not there, so that citation is not shown.
- the rule "student/student-role-required" ('src/routes/middleware.js:27-34'): the rule check did not confirm it: the check answered "partly": The middleware is generic for any roles; it doesn't by itself show 'student' being required on these specific endpoints..
- a rule read for 'GET /api/student/overview' ('src/vc/wallet.js:57-86'): number(s) 1 not on the cited lines.
- a rule read for 'GET /api/student/overview' ('src/services/views.js:18', 'src/consent/engine.js:7'): the rule check did not confirm it: number(s) 0 not on the cited lines.
- a rule read for 'POST /api/student/grants/{grantId}/eligibility/request' ('src/services/grants.js:181'): number(s) 409 not on the cited lines.
- a rule read for 'POST /api/student/grants/{grantId}/eligibility/request' ('src/services/grants.js:47-50'): number(s) 404 not on the cited lines.
- a rule read for 'POST /api/student/grants/{grantId}/eligibility/request' ('src/services/grants.js:211-218'): number(s) 72 not on the cited lines.
- a rule read for 'POST /api/student/grants/{grantId}/eligibility/verify' ('src/services/grants.js:272-276'): number(s) 2 not on the cited lines.
- a rule read for 'POST /api/student/grants/{grantId}/eligibility/verify' ('src/services/grants.js:304'): the rule check did not confirm it: the check answered "partly": Shows overall verified is ANDed with identityPassed, but the prior credential verifier result (verification.verified's initial value) is.
- a rule read for 'POST /api/student/grants/{grantId}/payments' ('src/decision/engine.js:1-6'): it cites lines that are not in the code.
- a rule read for 'POST /api/student/grants/{grantId}/payments/preview' ('src/decision/engine.js:58-63'): the rule check did not confirm it: the check answered "partly": Shows FLAGGED > APPROVAL_REQUIRED > APPROVED precedence but REJECTED check is not in the cited lines..
- a rule read for 'POST /api/student/grants/{grantId}/withdraw-consent' ('src/services/grants.js:346'): number(s) 409 not on the cited lines.
- a rule read for 'POST /api/student/grants/{grantId}/withdraw-consent' ('src/services/grants.js:347'): literal 'decline' not on the cited lines.
- a rule read for 'POST /api/student/grants/{grantId}/withdraw-consent' ('src/services/grants.js:48-49'): number(s) 404 not on the cited lines.
- a rule read for 'POST /api/student/wallet/present' ('src/vc/wallet.js:91-92'): number(s) 404 not on the cited lines.
- a rule read for 'POST /api/student/wallet/present' ('src/vc/wallet.js:93-95'): number(s) 400 not on the cited lines.
- the flow "student/eligibility-then-identity": its cited lines do not hold what it says (it cites 'src/services/grants.js:179-220', 'src/services/grants.js:242-262').
- the flow "student/grant-activation-flow": its cited lines do not hold what it says (it cites 'src/routes/student.js:106-122').
- the flow "student/payment-initiation-flow": its cited lines do not hold what it says (it cites 'src/routes/student.js:117-140').
- the flow "student/sample-proof-then-identity": its cited lines do not hold what it says (it cites 'src/routes/student.js:98-103', 'src/routes/student.js:90-94').
- the flow "student/student-grant-detail-flow": its cited lines do not hold what it says (it cites 'src/routes/student.js:75-82').
- the flow "student/student-overview-flow": its cited lines do not hold what it says (it cites 'src/routes/student.js:51-73').
- the story "student/student-view-overview": its cited lines do not hold what it says (it cites 'src/routes/student.js:51-73').
- the flow "student/withdraw-consent-flow": its cited lines do not hold what it says (it cites 'src/routes/student.js:142-146', 'src/services/grants.js:343-359').

## Interfaces

- `GET /api/student/grants/{grantId}` (see [04-interfaces](../04-interfaces.md))
- `GET /api/student/overview` (see [04-interfaces](../04-interfaces.md))
- `POST /api/student/aadhaar/sample-proof` (see [04-interfaces](../04-interfaces.md))
- `POST /api/student/grants/{grantId}/eligibility/identity` (see [04-interfaces](../04-interfaces.md))
- `POST /api/student/grants/{grantId}/eligibility/request` (see [04-interfaces](../04-interfaces.md))
- `POST /api/student/grants/{grantId}/eligibility/verify` (see [04-interfaces](../04-interfaces.md))
- `POST /api/student/grants/{grantId}/payments` (see [04-interfaces](../04-interfaces.md))
- `POST /api/student/grants/{grantId}/payments/preview` (see [04-interfaces](../04-interfaces.md))
- `POST /api/student/grants/{grantId}/withdraw-consent` (see [04-interfaces](../04-interfaces.md))
- `POST /api/student/wallet/present` (see [04-interfaces](../04-interfaces.md))

## User flows

- As a student, I can initiate a payment against my grant so that the system evaluates, decides, and records the transaction. — `src/routes/student.js:131-140`
- As a student, I can preview a payment against my grant so that I know the outcome, risk and merchant details before paying. — `src/routes/student.js:125-129`, `src/services/payments.js:87-101`
- As a student, I can request an eligibility challenge for a grant so that I can later prove identity and present the required credential claims. — `src/services/grants.js:179-220`
- As a student, I can generate a sample Aadhaar proof (only in the simulated UIDAI environment) so that I can test the identity verification flow. — `src/routes/student.js:98-103`
- As a student, I can submit a verification presentation and consent acceptance for my grant so that the grant becomes active. — `src/routes/student.js:117-122`
- As a student, I can submit my Aadhaar offline proof so that my identity is verified before grant eligibility is settled. — `src/routes/student.js:90-94`, `src/services/grants.js:242-262`
- As a student, I can view one of my own grants with its transactions so that I can track its usage. — `src/routes/student.js:75-82`
- As a student, I can present a selectively-disclosed credential from my wallet to a verifier audience so that I can prove claims without revealing the full credential. — `src/routes/student.js:106-115`
- As a student, I can withdraw my consent for a grant so that it is closed and no longer usable. — `src/routes/student.js:142-146`

## Questions for the team

- [OQ-02](../open-questions.md#oq-02) (Team Lead): Which team owns each module?
- [OQ-03](../open-questions.md#oq-03) (Tech Lead): Which areas are fragile or must not be touched, and what debt is known?
- [OQ-11](../open-questions.md#oq-11) (PM): What is the module "student" responsible for, in one sentence?
- [OQ-28](../open-questions.md#oq-28) (PM): What specific conditions (beyond usedAt and grantId/studentId match) make openChallenge treat a challenge as invalid (e.g. TTL expiry), since only a partial condition is shown?
- [OQ-29](../open-questions.md#oq-29) (PM): What exact validation rule does idParam (used to parse req.params.grantId) enforce — the code shown only calls parse(idParam, ...) without showing the schema definition.
- [OQ-30](../open-questions.md#oq-30) (PM): Does the preview endpoint have any side effects (e.g. logging a preview attempt) beyond computing and returning the decision, since the code shown only calls evaluate/preview without a store write?
- [OQ-31](../open-questions.md#oq-31) (PM): What value is ctx.verifierAudience configured to in each environment, and is it rejectable to test the mismatch case deterministically?
