# Module: institution

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `fe7847e7-d7c1-4264-94d9-f1eb3cf8f1fd` on 18-12-2026. Status: Proposed._

- **Responsibility:** TBD (OQ-68)
- **Owner team:** TBD (OQ-15)
- **Last verified:** code at commit 781c6ab1cd3b088ba55b1ac4c4b58c44fc935149

## Interfaces

- `GET /api/institution/credentials` (see [04-interfaces](../04-interfaces.md))
- `GET /api/institution/grants` (see [04-interfaces](../04-interfaces.md))
- `GET /api/institution/grants/{grantId}` (see [04-interfaces](../04-interfaces.md))
- `GET /api/institution/overview` (see [04-interfaces](../04-interfaces.md))
- `GET /api/institution/reviews` (see [04-interfaces](../04-interfaces.md))
- `GET /api/institution/students` (see [04-interfaces](../04-interfaces.md))
- `GET /api/institution/transactions` (see [04-interfaces](../04-interfaces.md))
- `POST /api/institution/credentials` (see [04-interfaces](../04-interfaces.md))
- `POST /api/institution/credentials/{credentialId}/revoke` (see [04-interfaces](../04-interfaces.md))
- `POST /api/institution/grants` (see [04-interfaces](../04-interfaces.md))
- `POST /api/institution/grants/{grantId}/status` (see [04-interfaces](../04-interfaces.md))
- `POST /api/institution/students` (see [04-interfaces](../04-interfaces.md))
- `POST /api/institution/transactions/{txnRef}/review` (see [04-interfaces](../04-interfaces.md))
- `PUT /api/institution/grants/{grantId}/policy` (see [04-interfaces](../04-interfaces.md))

## Business rules

- **BR-053** A transaction can only be approved if the grant is ACTIVE, not expired, has sufficient balance, and (if eligibility exists) the credential is not revoked. — `src/services/payments.js:198-211`
- TBD (OQ-31)
- **BR-054** A student's latest credential format defaults to 'vc+sd-jwt' when not set. — `src/routes/institution.js:69`
- TBD (OQ-32)
- TBD (OQ-33)
- TBD (OQ-34)
- TBD (OQ-35)
- **BR-055** A newly created grant starts in PENDING_ELIGIBILITY status with zero utilised and held amounts. — `src/services/grants.js:122-126`
- TBD (OQ-36)
- **BR-056** A grant's per-transaction limit cannot exceed the total grant amount. — `src/services/grants.js:75`
- **BR-057** A grant lookup by id only succeeds if the grant's institutionId matches the caller's institution; otherwise it is treated as not found. — `src/services/grants.js:41-45`
- TBD (OQ-37)
- TBD (OQ-38)
- TBD (OQ-38)
- TBD (OQ-39)
- TBD (OQ-40)
- TBD (OQ-41)
- **BR-058** The overview is scoped to the caller's own institution, derived from the authenticated user. — `src/routes/institution.js:25`
- **BR-059** The reviews list only includes transactions with status PENDING_REVIEW for the caller's institution, ordered oldest first. — `src/services/payments.js:37-39`
- TBD (OQ-42)
- TBD (OQ-43)
- TBD (OQ-44)
- **BR-060** A transaction can only be reviewed while it is in PENDING_REVIEW status. — `src/services/payments.js:194`
- TBD (OQ-45)
- **BR-061** A new student's date of birth must be in the past. — `src/services/students.js:38`
- **BR-062** A new student's enrolment-until date must be today or later to issue an identity credential. — `src/services/students.js:39`
- **BR-063** A student ID, login username, and institution+email combination must each be unique. — `src/services/students.js:40-42`
- TBD (OQ-46)
- **BR-064** The students list is scoped to the caller's own institution, derived from the authenticated user. — `src/routes/institution.js:48`
- **BR-065** Credentials are filtered to those belonging to the current user's institution (institutionId) and sorted by issuedAt descending. — `src/routes/institution.js:164`
- **BR-066** Student names are looked up in bulk for all unique studentIds present in the credential records. — `src/routes/institution.js:165`, `src/routes/institution.js:28-33`
- **BR-067** If no matching student record is found for a credential's studentId, the raw studentId is used as studentName instead. — `src/routes/institution.js:168-169`
- **BR-068** Access to this route is restricted to users with the institution_admin role at the router mount level. — `src/app.js:45`
- **BR-069** Grants are listed filtered by the current user's institutionId, sorted NEWEST_FIRST. — `src/services/grants.js:53-55`
- **BR-070** Students referenced by grants' studentId are batch-fetched and matched to each grant for the view. — `src/routes/institution.js:28-33`
- **BR-071** availablePaise in the response is clamped to a minimum of 0 even if utilised+held exceeds amount. — `src/services/views.js:18`
- **BR-072** daysRemaining is clamped to a minimum of 0. — `src/services/views.js:21`
- **BR-073** A grant is only returned if it belongs to the requesting user's institution (grant.institutionId === actor.institutionId). — `src/services/grants.js:41-45`
- TBD (OQ-47)
- **BR-074** The institution is derived from the current authenticated user's institutionId, not from a request parameter. — `src/routes/institution.js:25`
- **BR-075** Transaction view is built with audience='institution', exposing reviewer identity and student name fields not shown to other audiences. — `src/services/views.js:52-91`
- TBD (OQ-49)
- TBD (OQ-50)
- **BR-076** Reviews returned are transactions for the institution's id with status 'PENDING_REVIEW', sorted by createdAt ascending. — `src/services/payments.js:37-39`
- TBD (OQ-51)
- **BR-077** Grants for each student are all grants whose studentId matches the student's id, without limiting to a single latest grant. — `src/routes/institution.js:70`
- TBD (OQ-52)
- TBD (OQ-53)
- **BR-078** The institution is resolved via ctx.grants.institution using the institutionId of the current authenticated user, not from any request parameter. — `src/routes/institution.js:25`
- **BR-079** Student records are fetched in bulk for the distinct studentIds present in the transactions, then looked up per transaction via a Map. — `src/routes/institution.js:28-33`
- **BR-080** Student info is only included in the view when audience is 'institution' and a matching student record was found. — `src/services/views.js:89`
- TBD (OQ-54)
- **BR-081** The requested student must belong to the institution of the currently authenticated user, otherwise treated as not found. — `src/routes/institution.js:178`
- **BR-082** The issued credential's validUntil is the earlier of now+12 months and the student's enrolmentUntil end-of-day (UTC), and issuance is refused if the course has already ended. — `src/vc/issuer.js:93-96`
- TBD (OQ-55)
- **BR-083** A credential can only be revoked/viewed if it exists and belongs to the institution of the current authenticated user. — `src/routes/institution.js:188`
- **BR-084** If the credential is already REVOKED, the handler short-circuits and returns the existing record without calling issuer.revoke again. — `src/routes/institution.js:190`
- TBD (OQ-56)
- **BR-085** The student must exist and belong to the same institution as the acting user, otherwise the grant is not created. — `src/services/grants.js:74`
- **BR-086** The per-transaction maximum (rules.maxTransactionPaise) cannot exceed the total grant amount (amountPaise). — `src/services/grants.js:75`
- **BR-087** The consent policy's eligibility section (credentialType, trustedIssuerDids, requiredClaims, optionalClaims) is always server-set based on the institution, not client-supplied. — `src/consent/policy.js:71-81`
- **BR-088** Newly created grants start in PENDING_ELIGIBILITY status. — `src/services/grants.js:126`
- TBD (OQ-57)
- **BR-089** Only users with role institution_admin may call endpoints mounted under this router path. — `src/app.js:45`
- **BR-090** A grant can only be accessed by actors whose institutionId matches the grant's institutionId. — `src/services/grants.js:41-45`
- **BR-091** Status change is serialized per grantId via a mutex to avoid concurrent mutation races. — `src/services/grants.js:170-175`
- **BR-092** Setting status to CLOSED or EXPIRED triggers cancellation of pending review payments tied to the grant. — `src/services/grants.js:386-388`
- **BR-093** Every status change is recorded via ctx.ledger.submit('UpdateGrantStatus', ...) and logged with actor and transaction id. — `src/services/grants.js:385-389`
- **BR-094** Registration runs serialized per institution-wide 'student-registration' mutex key to avoid concurrent duplicate registrations. — `src/services/students.js:36`
- **BR-095** Date of birth must be strictly before today's date (UTC ISO date comparison). — `src/services/students.js:38`
- **BR-096** Enrolment end date must be today or later. — `src/services/students.js:39`
- **BR-097** Issued credential's validUntil ends at the course end date, capped at 12 months from issuance, whichever is sooner. — `src/vc/issuer.js:93-96`
- TBD (OQ-59)
- **BR-098** Only a transaction belonging to the acting institution (existing.institutionId === actor.institutionId) can be reviewed. — `src/services/payments.js:189`
- **BR-099** The transaction must be in PENDING_REVIEW status at the time of locked re-read. — `src/services/payments.js:194`
- **BR-100** Approval requires the grant to be ACTIVE, not expired, have sufficient balance, and (if eligibility is set) not have a REVOKED credential status. — `src/services/payments.js:196-211`
- **BR-101** The review decision is recorded on the ledger via RecordReview before transaction/grant state is updated. — `src/services/payments.js:214-223`
- **BR-102** If approved, execute() is additionally invoked to attempt the actual payment via the payment rail. — `src/services/payments.js:233`
- TBD (OQ-60)
- **BR-103** Policy cannot be updated if the grant's status is CLOSED or EXPIRED. — `src/services/grants.js:142`
- **BR-104** maxTransactionPaise in the submitted rules cannot exceed the grant's total amountPaise. — `src/services/grants.js:143`
- **BR-105** The new policy must differ (by hash) from the current policy; identical rules are rejected. — `src/services/grants.js:146`
- **BR-106** Only grants belonging to the actor's own institution can be fetched/updated (getForInstitution checks institutionId match). — `src/services/grants.js:41-44`
- **BR-107** Submitted spending rules are validated: permittedCategories must be unique; approvalRequiredCategories and categoryLimitsPaise keys must be subsets of permittedCategories; riskApprovalThreshold must be below riskFlagThreshold; approvalThresholdPaise (if set) must be below maxTransactionPaise. — `src/consent/policy.js:24-51`
- **BR-108** Server always overwrites/sets the eligibility portion of the policy (credentialType, trustedIssuerDids, requiredClaims, optionalClaims) regardless of client input, since spendingRulesSchema is a strictObject that does not include eligibility fields. — `src/consent/policy.js:71-80`
- TBD (OQ-61)

## Implementation notes

How the code is written. These are not business rules and have no BR id.

- transactionView is called with audience 'institution', and grantView is matched to the transaction's grantId via a Map lookup. — `src/routes/institution.js:141-142`

## User flows

- As an institution admin, I can change a grant's status so that it can be suspended, resumed, or closed. — `src/routes/institution.js:123-128`, `src/services/grants.js:170-175`
- As an institution admin, I can create a learning grant for one of my students so that funds become available under a spending policy. — `src/routes/institution.js:110-114`, `src/services/grants.js:71-137`
- As an institution admin, I can register a new student so that they get a login account and an identity credential. — `src/routes/institution.js:76-78`, `src/services/students.js:35-73`
- TBD (OQ-62)
- As an institution admin, I can list issued credentials for my institution's students so that I can see enrolment/eligibility status with names. — `src/routes/institution.js:162-172`
- As an institution admin, I can list all grants belonging to my institution so that I can monitor their status and utilisation. — `src/routes/institution.js:80-86`
- TBD (OQ-63)
- As an institution admin, I can list transactions pending review so that I can act on flagged or approval-required payments. — `src/routes/institution.js:130-145`
- As an institution admin, I can view a single grant's detail, its transactions, and consent versions so that I can review its full history. — `src/routes/institution.js:88-108`
- As an institution admin, I can view my institution's overview (profile, audit summary, recent transactions) so that I can monitor grant activity. — `src/routes/institution.js:35-44`
- As an institution admin, I can list my institution's students with their credential and grant status so that I can track enrolment and grant eligibility. — `src/routes/institution.js:46-74`
- TBD (OQ-64)
- As an institution admin, I can issue an eligibility credential to one of my institution's students so that the student can later prove eligibility for a grant. — `src/routes/institution.js:174-182`
- As an institution admin, I can list all payment transactions for my institution so that I can monitor grant spending. — `src/routes/institution.js:147-152`
- TBD (OQ-65)
- TBD (OQ-66)
- As an institution admin, I can approve or reject a pending transaction so that the grant balance and transaction status reflect the review outcome. — `src/routes/institution.js:154-159`, `src/services/payments.js:187-236`
- As an institution admin, I can revoke a previously issued credential belonging to my institution so that it can no longer be used to prove eligibility. — `src/routes/institution.js:184-191`
- TBD (OQ-67)
- As an institution admin, I can update the spending policy rules on one of my institution's grants so that future payments are evaluated against the new limits. — `src/routes/institution.js:116-121`

## Known issues and do-not-touch

- TBD (OQ-16)
