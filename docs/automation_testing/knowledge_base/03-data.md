# Data

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `e17dda4b-8bd3-4978-b348-27c5b72331b8` on 25-12-2026. Status: Proposed._

Personal data is listed by field name only. No value is shown.

## Challenge

- **Defined at:** `src/db/models/challenge.js:8-19`
- **Created and updated times:** not kept
- **Personal-data fields:** none by name

| Field | Type | Required | Unique | Default | Allowed values | Refers to | Source |
|---|---|---|---|---|---|---|---|
| `id` | String | yes | yes | — | — | — | `src/db/models/challenge.js:8` |
| `_rev` | Number | yes | no | 0 | — | — | `src/db/models/challenge.js:9` |
| `grantId` | String | yes | no | — | — | — | `src/db/models/challenge.js:10` |
| `studentId` | String | yes | no | — | — | — | `src/db/models/challenge.js:11` |
| `nonce` | String | yes | no | — | — | — | `src/db/models/challenge.js:12` |
| `audience` | String | yes | no | — | — | — | `src/db/models/challenge.js:13` |
| `createdAt` | String | yes | no | — | — | — | `src/db/models/challenge.js:14` |
| `expiresAt` | String | yes | no | — | — | — | `src/db/models/challenge.js:15` |
| `usedAt` | String | no | no | — | — | — | `src/db/models/challenge.js:17` |
| `identityCheck` | identityCheckSchema | no | no | — | — | — | `src/db/models/challenge.js:19` |

## ConsentVersion

- **Defined at:** `src/db/models/consent-version.js:8-16`
- **Created and updated times:** not kept
- **Personal-data fields:** none by name

| Field | Type | Required | Unique | Default | Allowed values | Refers to | Source |
|---|---|---|---|---|---|---|---|
| `id` | String | yes | yes | — | — | — | `src/db/models/consent-version.js:8` |
| `_rev` | Number | yes | no | 0 | — | — | `src/db/models/consent-version.js:9` |
| `grantId` | String | yes | no | — | — | — | `src/db/models/consent-version.js:10` |
| `version` | Number | yes | no | — | — | — | `src/db/models/consent-version.js:11` |
| `policy` | consentPolicySchema | yes | no | — | — | — | `src/db/models/consent-version.js:12` |
| `policyHash` | String | yes | no | — | — | — | `src/db/models/consent-version.js:13` |
| `createdAt` | String | yes | no | — | — | — | `src/db/models/consent-version.js:14` |
| `createdBy` | String | yes | no | — | — | — | `src/db/models/consent-version.js:15` |
| `ledgerTxId` | String | yes | no | — | — | — | `src/db/models/consent-version.js:16` |

## Grant

- **Defined at:** `src/db/models/grant.js:20-96`
- **Created and updated times:** not kept
- **Personal-data fields:** none by name

| Field | Type | Required | Unique | Default | Allowed values | Refers to | Source |
|---|---|---|---|---|---|---|---|
| `id` | String | yes | yes | — | — | — | `src/db/models/grant.js:72` |
| `_rev` | Number | yes | no | 0 | — | — | `src/db/models/grant.js:73` |
| `institutionId` | String | yes | no | — | — | — | `src/db/models/grant.js:74` |
| `studentId` | String | yes | no | — | — | — | `src/db/models/grant.js:75` |
| `programName` | String | yes | no | — | — | — | `src/db/models/grant.js:76` |
| `programRef` | String | yes | no | — | — | — | `src/db/models/grant.js:77` |
| `beneficiaryRef` | String | yes | no | — | — | — | `src/db/models/grant.js:79` |
| `amountPaise` | Number | yes | no | — | — | — | `src/db/models/grant.js:80` |
| `utilisedPaise` | Number | yes | no | — | — | — | `src/db/models/grant.js:81` |
| `heldPaise` | Number | yes | no | — | — | — | `src/db/models/grant.js:83` |
| `validFrom` | String | yes | no | — | — | — | `src/db/models/grant.js:84` |
| `validUntil` | String | yes | no | — | — | — | `src/db/models/grant.js:85` |
| `status` | String | yes | no | — | PENDING_ELIGIBILITY, ACTIVE, SUSPENDED, CLOSED, EXPIRED | — | `src/db/models/grant.js:86` |
| `statusReason` | String | no | no | — | — | — | `src/db/models/grant.js:87` |
| `consentVersion` | Number | yes | no | — | — | — | `src/db/models/grant.js:88` |
| `policy` | consentPolicySchema | yes | no | — | — | — | `src/db/models/grant.js:89` |
| `policyHash` | String | yes | no | — | — | — | `src/db/models/grant.js:90` |
| `eligibility` | subdoc | no | no | — | — | — | `src/db/models/grant.js:91` |
| `eligibility.verifiedAt` | String | yes | no | — | — | — | `src/db/models/grant.js:33` |
| `eligibility.issuerDid` | String | yes | no | — | — | — | `src/db/models/grant.js:34` |
| `eligibility.credentialId` | String | yes | no | — | — | — | `src/db/models/grant.js:35` |
| `eligibility.subjectDid` | String | yes | no | — | — | — | `src/db/models/grant.js:36` |
| `eligibility.statusListUrl` | String | yes | no | — | — | — | `src/db/models/grant.js:37` |
| `eligibility.statusListIndex` | Number | yes | no | — | — | — | `src/db/models/grant.js:38` |
| `eligibility.disclosedClaims` | Mixed | yes | no | — | — | — | `src/db/models/grant.js:40` |
| `eligibility.presentationHash` | String | yes | no | — | — | — | `src/db/models/grant.js:41` |
| `eligibility.checks` | array | yes | no | — | — | — | `src/db/models/grant.js:42` |
| `eligibility.identity` | subdoc | no | no | — | — | — | `src/db/models/grant.js:44` |
| `eligibility.identity.method` | String | yes | no | — | AADHAAR_OVSE | — | `src/db/models/grant.js:20` |
| `eligibility.identity.provider` | String | yes | no | — | — | — | `src/db/models/grant.js:21` |
| `eligibility.identity.passed` | Boolean | yes | no | — | — | — | `src/db/models/grant.js:22` |
| `eligibility.identity.verifiedAt` | String | yes | no | — | — | — | `src/db/models/grant.js:23` |
| `eligibility.identity.resultHash` | String | yes | no | — | — | — | `src/db/models/grant.js:24` |
| `eligibility.identity.checks` | array | yes | no | — | — | — | `src/db/models/grant.js:25` |
| `studentConsent` | subdoc | no | no | — | — | — | `src/db/models/grant.js:92` |
| `studentConsent.termsVersion` | String | yes | no | — | — | — | `src/db/models/grant.js:52` |
| `studentConsent.termsHash` | String | yes | no | — | — | — | `src/db/models/grant.js:53` |
| `studentConsent.acceptedAt` | String | yes | no | — | — | — | `src/db/models/grant.js:54` |
| `studentConsent.withdrawnAt` | String | no | no | — | — | — | `src/db/models/grant.js:55` |
| `createdAt` | String | yes | no | — | — | — | `src/db/models/grant.js:93` |
| `createdBy` | String | yes | no | — | — | — | `src/db/models/grant.js:94` |
| `updatedAt` | String | yes | no | — | — | — | `src/db/models/grant.js:95` |
| `ledger` | subdoc | yes | no | — | — | — | `src/db/models/grant.js:96` |
| `ledger.createdTxId` | String | yes | no | — | — | — | `src/db/models/grant.js:63` |
| `ledger.activatedTxId` | String | no | no | — | — | — | `src/db/models/grant.js:64` |

## Institution

- **Defined at:** `src/db/models/institution.js:7-16`
- **Created and updated times:** not kept
- **Personal-data fields:** none by name

| Field | Type | Required | Unique | Default | Allowed values | Refers to | Source |
|---|---|---|---|---|---|---|---|
| `id` | String | yes | yes | — | — | — | `src/db/models/institution.js:7` |
| `_rev` | Number | yes | no | 0 | — | — | `src/db/models/institution.js:8` |
| `name` | String | yes | no | — | — | — | `src/db/models/institution.js:9` |
| `shortName` | String | yes | no | — | — | — | `src/db/models/institution.js:10` |
| `issuerDid` | String | yes | yes | — | — | — | `src/db/models/institution.js:12` |
| `disbursementVpa` | String | yes | no | — | — | — | `src/db/models/institution.js:14` |
| `sponsorName` | String | yes | no | — | — | — | `src/db/models/institution.js:16` |

## IssuedCredential

- **Defined at:** `src/db/models/issued-credential.js:7-21`
- **Created and updated times:** not kept
- **Personal-data fields:** none by name

| Field | Type | Required | Unique | Default | Allowed values | Refers to | Source |
|---|---|---|---|---|---|---|---|
| `id` | String | yes | yes | — | — | — | `src/db/models/issued-credential.js:7` |
| `_rev` | Number | yes | no | 0 | — | — | `src/db/models/issued-credential.js:8` |
| `institutionId` | String | yes | no | — | — | — | `src/db/models/issued-credential.js:9` |
| `studentId` | String | yes | no | — | — | — | `src/db/models/issued-credential.js:10` |
| `credentialUrn` | String | yes | yes | — | — | — | `src/db/models/issued-credential.js:12` |
| `subjectDid` | String | yes | no | — | — | — | `src/db/models/issued-credential.js:13` |
| `format` | String | no | no | — | bbs-2023, vc+sd-jwt | — | `src/db/models/issued-credential.js:14` |
| `statusListUrl` | String | yes | no | — | — | — | `src/db/models/issued-credential.js:15` |
| `statusListIndex` | Number | yes | no | — | — | — | `src/db/models/issued-credential.js:16` |
| `issuedAt` | String | yes | no | — | — | — | `src/db/models/issued-credential.js:17` |
| `validUntil` | String | yes | no | — | — | — | `src/db/models/issued-credential.js:18` |
| `status` | String | yes | no | — | ACTIVE, REVOKED | — | `src/db/models/issued-credential.js:19` |
| `revokedAt` | String | no | no | — | — | — | `src/db/models/issued-credential.js:20` |
| `revocationReason` | String | no | no | — | — | — | `src/db/models/issued-credential.js:21` |

## LedgerIndexEntry

- **Defined at:** `src/db/models/ledger-index.js:10-21`
- **Created and updated times:** not kept
- **Personal-data fields:** none by name

| Field | Type | Required | Unique | Default | Allowed values | Refers to | Source |
|---|---|---|---|---|---|---|---|
| `id` | String | yes | yes | — | — | — | `src/db/models/ledger-index.js:10` |
| `_rev` | Number | yes | no | 0 | — | — | `src/db/models/ledger-index.js:11` |
| `txId` | String | yes | no | — | — | — | `src/db/models/ledger-index.js:12` |
| `blockNumber` | Number | no | no | — | — | — | `src/db/models/ledger-index.js:13` |
| `timestamp` | String | yes | no | — | — | — | `src/db/models/ledger-index.js:14` |
| `fn` | String | yes | no | — | — | — | `src/db/models/ledger-index.js:16` |
| `eventType` | String | yes | no | — | — | — | `src/db/models/ledger-index.js:17` |
| `grantId` | String | no | no | — | — | — | `src/db/models/ledger-index.js:18` |
| `txnRef` | String | no | no | — | — | — | `src/db/models/ledger-index.js:19` |
| `data` | Mixed | yes | no | — | — | — | `src/db/models/ledger-index.js:21` |

## Merchant

- **Defined at:** `src/db/models/merchant.js:8-17`
- **Created and updated times:** not kept
- **Personal-data fields:** none by name

| Field | Type | Required | Unique | Default | Allowed values | Refers to | Source |
|---|---|---|---|---|---|---|---|
| `id` | String | yes | yes | — | — | — | `src/db/models/merchant.js:8` |
| `_rev` | Number | yes | no | 0 | — | — | `src/db/models/merchant.js:9` |
| `name` | String | yes | no | — | — | — | `src/db/models/merchant.js:10` |
| `vpa` | String | yes | no | — | — | — | `src/db/models/merchant.js:11` |
| `mcc` | String | yes | no | — | — | — | `src/db/models/merchant.js:13` |
| `category` | String | yes | no | — | — | — | `src/db/models/merchant.js:14` |
| `verified` | Boolean | yes | no | — | — | — | `src/db/models/merchant.js:15` |
| `registeredOn` | String | yes | no | — | — | — | `src/db/models/merchant.js:16` |
| `city` | String | yes | no | — | — | — | `src/db/models/merchant.js:17` |

## StatusList

- **Defined at:** `src/db/models/status-list.js:7-14`
- **Created and updated times:** not kept
- **Personal-data fields:** none by name

| Field | Type | Required | Unique | Default | Allowed values | Refers to | Source |
|---|---|---|---|---|---|---|---|
| `id` | String | yes | yes | — | — | — | `src/db/models/status-list.js:7` |
| `_rev` | Number | yes | no | 0 | — | — | `src/db/models/status-list.js:8` |
| `institutionId` | String | yes | no | — | — | — | `src/db/models/status-list.js:9` |
| `purpose` | String | yes | no | — | revocation | — | `src/db/models/status-list.js:10` |
| `bits` | String | yes | no | — | — | — | `src/db/models/status-list.js:12` |
| `usedIndices` | array | yes | no | — | — | — | `src/db/models/status-list.js:14` |

## Student

- **Defined at:** `src/db/models/student.js:10-26`
- **Created and updated times:** not kept
- **Personal-data fields:** `email`, `dateOfBirth`, `phone`

| Field | Type | Required | Unique | Default | Allowed values | Refers to | Source |
|---|---|---|---|---|---|---|---|
| `id` | String | yes | yes | — | — | — | `src/db/models/student.js:10` |
| `_rev` | Number | yes | no | 0 | — | — | `src/db/models/student.js:11` |
| `institutionId` | String | yes | no | — | — | — | `src/db/models/student.js:12` |
| `givenName` | String | yes | no | — | — | — | `src/db/models/student.js:13` |
| `familyName` | String | yes | no | — | — | — | `src/db/models/student.js:14` |
| `email` | String | yes | no | — | — | — | `src/db/models/student.js:15` |
| `dateOfBirth` | String | yes | no | — | — | — | `src/db/models/student.js:16` |
| `programme` | String | yes | no | — | — | — | `src/db/models/student.js:17` |
| `department` | String | no | no | — | — | — | `src/db/models/student.js:18` |
| `phone` | String | no | no | — | — | — | `src/db/models/student.js:19` |
| `enrolmentFrom` | String | no | no | — | — | — | `src/db/models/student.js:20` |
| `enrolmentUntil` | String | no | no | — | — | — | `src/db/models/student.js:21` |
| `yearOfStudy` | Number | yes | no | — | — | — | `src/db/models/student.js:22` |
| `enrolmentStatus` | String | yes | no | — | ACTIVE, SUSPENDED, GRADUATED | — | `src/db/models/student.js:23` |
| `learningGrantEligible` | Boolean | yes | no | — | — | — | `src/db/models/student.js:25` |
| `scholarshipCategory` | String | yes | no | — | — | — | `src/db/models/student.js:26` |

## Transaction

- **Defined at:** `src/db/models/transaction.js:12-116`
- **Created and updated times:** not kept
- **Personal-data fields:** none by name

| Field | Type | Required | Unique | Default | Allowed values | Refers to | Source |
|---|---|---|---|---|---|---|---|
| `id` | String | yes | yes | — | — | — | `src/db/models/transaction.js:102` |
| `_rev` | Number | yes | no | 0 | — | — | `src/db/models/transaction.js:103` |
| `grantId` | String | yes | no | — | — | — | `src/db/models/transaction.js:104` |
| `studentId` | String | yes | no | — | — | — | `src/db/models/transaction.js:105` |
| `institutionId` | String | yes | no | — | — | — | `src/db/models/transaction.js:106` |
| `merchant` | subdoc | yes | no | — | — | — | `src/db/models/transaction.js:107` |
| `merchant.id` | String | no | no | — | — | — | `src/db/models/transaction.js:12` |
| `merchant.name` | String | yes | no | — | — | — | `src/db/models/transaction.js:13` |
| `merchant.vpa` | String | yes | no | — | — | — | `src/db/models/transaction.js:14` |
| `merchant.mcc` | String | no | no | — | — | — | `src/db/models/transaction.js:15` |
| `merchant.category` | String | no | no | — | — | — | `src/db/models/transaction.js:16` |
| `merchant.verified` | Boolean | yes | no | — | — | — | `src/db/models/transaction.js:17` |
| `merchant.registeredDays` | Number | no | no | — | — | — | `src/db/models/transaction.js:18` |
| `amountPaise` | Number | yes | no | — | — | — | `src/db/models/transaction.js:108` |
| `category` | String | yes | no | — | — | — | `src/db/models/transaction.js:109` |
| `note` | String | no | no | — | — | — | `src/db/models/transaction.js:110` |
| `status` | String | yes | no | — | PENDING_REVIEW, REJECTED, PROCESSING, COMPLETED, PAYMENT_FAILED | — | `src/db/models/transaction.js:111` |
| `decision` | subdoc | yes | no | — | — | — | `src/db/models/transaction.js:112` |
| `decision.record` | subdoc | yes | no | — | — | — | `src/db/models/transaction.js:56` |
| `decision.record.category` | String | yes | no | — | — | — | `src/db/models/transaction.js:39` |
| `decision.record.outcome` | String | yes | no | — | APPROVED, FLAGGED, APPROVAL_REQUIRED, REJECTED | — | `src/db/models/transaction.js:42` |
| `decision.record.reasons` | — | yes | no | — | — | — | `src/db/models/transaction.js:43` |
| `decision.record.riskScore` | Number | no | no | — | — | — | `src/db/models/transaction.js:45` |
| `decision.record.riskModelVersion` | String | no | no | — | — | — | `src/db/models/transaction.js:46` |
| `decision.record.consentVersion` | Number | yes | no | — | — | — | `src/db/models/transaction.js:47` |
| `decision.summary` | String | yes | no | — | — | — | `src/db/models/transaction.js:57` |
| `decision.risk` | Mixed | no | no | — | — | — | `src/db/models/transaction.js:59` |
| `decision.riskUnavailableReason` | String | no | no | — | — | — | `src/db/models/transaction.js:60` |
| `decision.decisionHash` | String | yes | no | — | — | — | `src/db/models/transaction.js:61` |
| `decision.ledgerTxId` | String | yes | no | — | — | — | `src/db/models/transaction.js:62` |
| `review` | subdoc | no | no | — | — | — | `src/db/models/transaction.js:113` |
| `review.outcome` | String | yes | no | — | APPROVED, REJECTED | — | `src/db/models/transaction.js:70` |
| `review.reviewerUserId` | String | yes | no | — | — | — | `src/db/models/transaction.js:71` |
| `review.note` | String | yes | no | — | — | — | `src/db/models/transaction.js:72` |
| `review.reviewedAt` | String | yes | no | — | — | — | `src/db/models/transaction.js:73` |
| `review.ledgerTxId` | String | yes | no | — | — | — | `src/db/models/transaction.js:74` |
| `payment` | subdoc | no | no | — | — | — | `src/db/models/transaction.js:114` |
| `payment.rail` | String | yes | no | — | UPI_SIMULATED | — | `src/db/models/transaction.js:82` |
| `payment.status` | String | yes | no | — | SUCCESS, FAILED | — | `src/db/models/transaction.js:83` |
| `payment.payerVpa` | String | yes | no | — | — | — | `src/db/models/transaction.js:84` |
| `payment.payeeVpa` | String | yes | no | — | — | — | `src/db/models/transaction.js:85` |
| `payment.rrn` | String | no | no | — | — | — | `src/db/models/transaction.js:87` |
| `payment.upiTxnId` | String | no | no | — | — | — | `src/db/models/transaction.js:88` |
| `payment.completedAt` | String | yes | no | — | — | — | `src/db/models/transaction.js:89` |
| `payment.failureReason` | String | no | no | — | — | — | `src/db/models/transaction.js:90` |
| `payment.paymentRefHash` | String | no | no | — | — | — | `src/db/models/transaction.js:92` |
| `payment.ledgerTxId` | String | no | no | — | — | — | `src/db/models/transaction.js:94` |
| `createdAt` | String | yes | no | — | — | — | `src/db/models/transaction.js:115` |
| `updatedAt` | String | yes | no | — | — | — | `src/db/models/transaction.js:116` |

## User

- **Defined at:** `src/db/models/user.js:9-20`
- **Created and updated times:** not kept
- **Personal-data fields:** none by name

| Field | Type | Required | Unique | Default | Allowed values | Refers to | Source |
|---|---|---|---|---|---|---|---|
| `id` | String | yes | yes | — | — | — | `src/db/models/user.js:9` |
| `_rev` | Number | yes | no | 0 | — | — | `src/db/models/user.js:10` |
| `username` | String | yes | no | — | — | — | `src/db/models/user.js:11` |
| `displayName` | String | yes | no | — | — | — | `src/db/models/user.js:12` |
| `passwordHash` | String | no | no | — | — | — | `src/db/models/user.js:13` |
| `role` | String | yes | no | — | student, institution_admin, auditor | — | `src/db/models/user.js:14` |
| `institutionId` | String | no | no | — | — | — | `src/db/models/user.js:16` |
| `studentId` | String | no | no | — | — | — | `src/db/models/user.js:18` |
| `organisation` | String | no | no | — | — | — | `src/db/models/user.js:20` |

## Wallet

- **Defined at:** `src/db/models/wallet.js:7-37`
- **Created and updated times:** not kept
- **Personal-data fields:** none by name

| Field | Type | Required | Unique | Default | Allowed values | Refers to | Source |
|---|---|---|---|---|---|---|---|
| `id` | String | yes | yes | — | — | — | `src/db/models/wallet.js:32` |
| `_rev` | Number | yes | no | 0 | — | — | `src/db/models/wallet.js:33` |
| `studentId` | String | yes | yes | — | — | — | `src/db/models/wallet.js:34` |
| `holderDid` | String | yes | no | — | — | — | `src/db/models/wallet.js:35` |
| `holderKey` | subdoc | yes | no | — | — | — | `src/db/models/wallet.js:36` |
| `holderKey.kty` | String | yes | no | — | OKP | — | `src/db/models/wallet.js:7` |
| `holderKey.crv` | String | yes | no | — | Ed25519 | — | `src/db/models/wallet.js:8` |
| `holderKey.x` | String | yes | no | — | — | — | `src/db/models/wallet.js:9` |
| `holderKey.d` | String | yes | no | — | — | — | `src/db/models/wallet.js:10` |
| `credentials` | array | yes | no | — | — | — | `src/db/models/wallet.js:37` |

- **Lawful basis and consent:** TBD (OQ-13)
- **Retention and residency:** TBD (OQ-14)
