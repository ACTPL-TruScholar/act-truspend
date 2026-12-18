# Module: student

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `fe7847e7-d7c1-4264-94d9-f1eb3cf8f1fd` on 18-12-2026. Status: Proposed._

- **Responsibility:** TBD (OQ-101)
- **Owner team:** TBD (OQ-15)
- **Last verified:** code at commit 781c6ab1cd3b088ba55b1ac4c4b58c44fc935149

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

## Business rules

- **BR-115** Aadhaar identity verification requires explicit consent in the request body; without it the request is rejected as unprocessable. — `src/services/grants.js:246`
- **BR-116** A verification challenge can be consumed only once; reuse is rejected as unprocessable. — `src/services/grants.js:272-276`
- **BR-117** Eligibility verification requires the student to accept the consent notice. — `src/services/grants.js:278`
- **BR-118** Eligibility can only be verified while the grant's status is PENDING_ELIGIBILITY; otherwise it conflicts as already settled. — `src/services/grants.js:267`
- **BR-119** Eligibility can only be requested or identity-verified while the grant status is PENDING_ELIGIBILITY; once settled, both actions are rejected with a conflict. — `src/services/grants.js:179-182`, `src/services/grants.js:244-246`
- **BR-120** If the submitted terms hash does not match the current consent terms hash, verification is rejected as terms changed. — `src/services/grants.js:279-280`
- **BR-121** The verification (including Aadhaar identity check) must come out verified, or activation is rejected as unprocessable. — `src/services/grants.js:304-308`
- **BR-122** A student can only fetch a grant that belongs to them; otherwise it is treated as not found. — `src/services/grants.js:47-51`
- **BR-123** If the ledger refuses an approved payment decision for a known reason, the payment is recorded as rejected instead of failing the request. — `src/services/payments.js:133-141`
- **BR-124** A payment whose status resolves to PENDING_REVIEW increases the grant's held amount by the payment amount. — `src/services/payments.js:177-179`
- TBD (OQ-85)
- **BR-125** A sample proof generated with the STALE scenario is backdated beyond the maximum accepted proof age (72 hours plus 24), so it exercises the freshness check. — `src/identity/aadhaar-ovse.js:19-23`, `src/identity/aadhaar-ovse.js:61`
- TBD (OQ-86)
- TBD (OQ-87)
- TBD (OQ-87)
- TBD (OQ-88)
- **BR-126** A wallet presentation request is rejected as not found unless the audience matches the server's configured verifier audience. — `src/routes/student.js:109`
- **BR-127** Presentation fails with not found when the named credential is not in the student's wallet. — `src/vc/wallet.js:91-92`
- **BR-128** Disclosed claim names must all exist on the credential, else the request is rejected as a bad request. — `src/vc/wallet.js:93-95`
- **BR-129** Consent cannot be withdrawn on a grant that is already CLOSED or EXPIRED; the request conflicts. — `src/services/grants.js:346`
- **BR-130** Withdrawing consent on a grant still PENDING_ELIGIBILITY is recorded as the beneficiary declining the grant, otherwise as withdrawal. — `src/services/grants.js:347-353`
- **BR-131** A student can only retrieve a grant that belongs to them (grant.studentId must equal actor.studentId), otherwise it is treated as not found. — `src/services/grants.js:48-49`
- **BR-132** The authenticated user must have an associated student record (user.studentId) that exists in the store, otherwise access is forbidden. — `src/routes/student.js:44-49`
- **BR-133** Each wallet credential's status is 'UNKNOWN' if no matching issuedCredentials record exists; revokedAt and revocationReason default to null similarly. — `src/routes/student.js:58`
- **BR-134** Grant availablePaise is clamped to a minimum of 0 via Math.max(0, availablePaise(grant)). — `src/services/views.js:18`
- **BR-135** Grant daysRemaining is clamped to a minimum of 0, computed from validUntil minus the current time divided by DAY_MS. — `src/services/views.js:21`
- **BR-136** Identity verification is only allowed while the grant status is PENDING_ELIGIBILITY; otherwise a conflict is thrown. — `src/services/grants.js:245`
- **BR-137** Aadhaar consent (input.aadhaarConsent) must be present or the request is rejected as unprocessable. — `src/services/grants.js:246`
- **BR-138** The referenced challenge must exist, belong to the same grant and student, be unused, and not be expired. — `src/services/grants.js:223-235`
- **BR-139** Overall passed flag is true only if every individual check passed. — `src/identity/aadhaar-ovse.js:113`
- TBD (OQ-89)
- TBD (OQ-90)
- **BR-140** A student can only request eligibility for a grant whose studentId matches the authenticated actor's studentId; otherwise treated as not found. — `src/services/grants.js:47-50`
- **BR-141** Every activation requires Aadhaar offline verification (OVSE) of the beneficiary, reflected in the identity field of the response. — `src/services/grants.js:211-217`
- **BR-142** The whole verification and activation operation runs inside a per-grantId mutex to serialize concurrent requests for the same grant. — `src/services/grants.js:265`
- **BR-143** Eligibility can only be verified once: grant must be in PENDING_ELIGIBILITY status. — `src/services/grants.js:267`
- **BR-144** Overall verification is only considered successful if both the credential verification checks pass AND the Aadhaar identity check passed. — `src/services/grants.js:304`
- **BR-145** Eligibility credential must disclose all of the policy's requiredClaims matching expected values. — `src/vc/verifier.js:210-222`
- TBD (OQ-91)
- **BR-146** If the ledger rejects an APPROVED decision with code INSUFFICIENT_BALANCE, GRANT_EXPIRED, or INVALID_STATE, the payment is re-recorded as REJECTED instead of failing the request. — `src/services/payments.js:132-148`
- TBD (OQ-92)
- TBD (OQ-93)
- **BR-147** Grant must be ACTIVE, within validFrom/validUntil window, otherwise consent is rejected with grant-state-specific messages. — `src/consent/engine.js:21-35`
- **BR-148** Eligibility credential: REVOKED rejects; UNKNOWN requires approval; otherwise passes. — `src/consent/engine.js:37-44`
- **BR-149** Category must be in policy.permittedCategories and merchant category (if present) must also match permitted categories, otherwise rejected. — `src/consent/engine.js:46-57`
- **BR-150** Merchant must not be blocked; if merchantRule is VERIFIED_ONLY an unverified merchant is rejected; unregistered or unverified merchants otherwise require approval. — `src/consent/engine.js:59-71`
- **BR-151** Amount must not exceed per-transaction limit, available grant balance, category limit, or daily transaction count limit, otherwise rejected. — `src/consent/engine.js:73-106`
- **BR-152** Amounts above approvalThresholdPaise or categories in approvalRequiredCategories require institutional approval. — `src/consent/engine.js:108-114`
- TBD (OQ-94)
- TBD (OQ-95)
- **BR-153** If the grant status is PENDING_ELIGIBILITY, withdrawing consent is treated as the beneficiary declining the grant (different reason text) rather than withdrawing consent. — `src/services/grants.js:347-353`
- **BR-154** Status transition is recorded via a ledger submission (UpdateGrantStatus) before the store update. — `src/services/grants.js:385`
- **BR-155** When closing a grant, pending payment reviews for that grant are cancelled. — `src/services/grants.js:386-388`
- TBD (OQ-96)
- **BR-156** If the stored credential has a verifiableCredential (BBS), a derived selective-disclosure credential and a holder-binding JWT are produced and returned as a JSON string with format 'bbs-2023'. — `src/vc/wallet.js:96-103`
- **BR-157** Otherwise the stored credential is treated as an SD-JWT and presentSdJwt selects only the chosen disclosures plus a key-binding JWT. — `src/vc/wallet.js:104-108`
- TBD (OQ-97)

## Implementation notes

How the code is written. These are not business rules and have no BR id.

- The entire verifyIdentity operation runs inside a mutex keyed by grantId to serialize concurrent requests for the same grant. — `src/services/grants.js:243`
- The grant ownership check (getForStudent) runs before acquiring the per-grant mutex, and the rest of initiation runs serialized per grantId via the mutex. — `src/services/payments.js:104-105`
- Withdraw consent runs inside a per-grantId mutex to serialize concurrent operations on the same grant. — `src/services/grants.js:344`

## User flows

- A student requests an eligibility challenge for a grant, then verifies identity against that challenge using an Aadhaar proof. — `src/services/grants.js:179-220`, `src/services/grants.js:242-262`, `test/aadhaar.test.js:51-69`
- A student verifies eligibility to activate a grant, then withdraws consent to close it. — `src/services/grants.js:264-359`
- TBD (OQ-98)
- As a student, I can submit a verification presentation and accept consent so that my grant becomes active. — `src/routes/student.js:117-122`
- TBD (OQ-99)
- As a student, I can initiate a payment against my grant so that the system evaluates it and records a decision. — `src/routes/student.js:131-140`
- As a student, I can preview a grant payment before executing it so that I can see the risk/outcome without committing funds. — `src/routes/student.js:125-129`, `src/services/payments.js:87-101`
- As a student, I can request an eligibility verification challenge for a grant so that I receive the terms, claims and identity requirements needed to proceed. — `src/services/grants.js:179-220`
- As a student, I can generate a sample Aadhaar proof in the simulated environment so that I can test the identity verification flow including failure scenarios. — `src/routes/student.js:98-103`, `src/identity/aadhaar-ovse.js:59-72`
- As a student, I can submit an Aadhaar offline proof against an open challenge so that my identity is verified before grant eligibility is settled. — `src/services/grants.js:242-262`
- As a student, I can view a single grant I hold (with its transactions) so that I can track its usage. — `src/routes/student.js:75-82`
- TBD (OQ-100)
- As a student, I can present a selectively-disclosed credential from my wallet to a known verifier so that I can prove claims without revealing my full credential. — `src/routes/student.js:106-115`
- As a student, I can withdraw consent on my grant so that it is closed and no longer usable. — `src/routes/student.js:142-146`
- A student presents a credential from the wallet and then uses the grant to make a payment. — `src/routes/student.js:106-140`

## Known issues and do-not-touch

- TBD (OQ-16)
