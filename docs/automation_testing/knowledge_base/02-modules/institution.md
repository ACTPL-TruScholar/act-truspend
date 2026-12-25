# Module: institution

_Source: the code of `ACTPL-TruScholar/act-truspend` at commit `781c6ab1cd3b`, read by run `e17dda4b-8bd3-4978-b348-27c5b72331b8` on 25-12-2026. Status: Proposed._

## Business rules

- **BR-037** A transaction can only be approved if the grant is ACTIVE, not expired, has sufficient balance, and the student's eligibility credential is not revoked. — `src/services/payments.js:198-211`
  - Tested by: [TC-146](../../test-cases.md#tc-146), [TC-147](../../test-cases.md#tc-147), [TC-148](../../test-cases.md#tc-148), [TC-149](../../test-cases.md#tc-149), SR-52 (passed)
- **BR-038** A grant's per-transaction limit cannot exceed the total grant amount. — `src/services/grants.js:75`
  - Tested by: [TC-113](../../test-cases.md#tc-113), SR-54 (passed)
- **BR-039** An institution admin can only fetch a grant that belongs to their own institution; otherwise it is treated as not found. — `src/services/grants.js:41-45`
  - Tested by: [TC-40](../../test-cases.md#tc-40), [TC-122](../../test-cases.md#tc-122), [TC-225](../../test-cases.md#tc-225), SR-56 (passed)
- **BR-040** A credential may only be issued for a student belonging to the caller's own institution. — `src/routes/institution.js:178`
  - Tested by: [TC-98](../../test-cases.md#tc-98), SR-59 (passed)
  - Also stated as: A student can only be issued a credential by the institution admin belonging to the same institution as the student (student.institutionId must equal institution.id).
- **BR-041** The overview and students data are scoped to the caller's own institution, derived from their user record. — `src/routes/institution.js:25`
  - Tested by: SR-61 (not run)
  - Also stated as: The institution scope is derived from the current authenticated user's institutionId, not from a request parameter.
  - Also stated as: The institution is resolved from the currently authenticated user's institutionId, not from a request parameter.
  - Also stated as: Institution scope is derived from the current authenticated user's institutionId, not a request parameter.
  - Also stated as: The institution is resolved from the current authenticated user's institutionId, not from any request parameter.
  - Also stated as: The institution is resolved as the institution belonging to the current authenticated user's institutionId.
- **BR-042** Pending reviews are transactions scoped to the institution with status PENDING_REVIEW, ordered oldest first. — `src/services/payments.js:37-39`
  - Tested by: SR-62 (not run)
  - Also stated as: pendingReviews queries transactions filtered by institutionId and status 'PENDING_REVIEW', sorted by createdAt ascending.
- **BR-043** The per-transaction limit in a new policy cannot exceed the grant's total amount. — `src/services/grants.js:143`
  - Tested by: [TC-227](../../test-cases.md#tc-227), SR-63 (not run)
  - Also stated as: The per-transaction limit in the new rules cannot exceed the grant's total amountPaise.
- **BR-044** A policy update must differ from the grant's current policy. — `src/services/grants.js:146`
  - Tested by: [TC-228](../../test-cases.md#tc-228), SR-64 (failed)
- **BR-045** A grant's policy cannot be updated while the grant is CLOSED or EXPIRED. — `src/services/grants.js:142`
  - Tested by: [TC-226](../../test-cases.md#tc-226), SR-65 (passed)
  - Also stated as: Policy cannot be updated if the grant is CLOSED or EXPIRED.
- **BR-046** A transaction can only be reviewed while it is awaiting review; otherwise the review is rejected. — `src/services/payments.js:194`
  - Tested by: [TC-145](../../test-cases.md#tc-145), SR-66 (passed)
- **BR-047** Revoking a credential that is already revoked returns the existing record without re-revoking. — `src/routes/institution.js:190`
  - Tested by: [TC-110](../../test-cases.md#tc-110), SR-67 (set-up fault only)
  - Also stated as: If the credential is already in status REVOKED, the handler returns the existing record without calling issuer.revoke again (idempotent short-circuit).
- **BR-048** A credential may only be revoked if it belongs to the caller's own institution. — `src/routes/institution.js:188`
  - Tested by: [TC-108](../../test-cases.md#tc-108), SR-68 (passed)
- **BR-049** A student's date of birth must be in the past, and course end date must be today or later to issue an identity credential. — `src/services/students.js:38-39`
  - Tested by: [TC-129](../../test-cases.md#tc-129), [TC-130](../../test-cases.md#tc-130), SR-69 (passed)
- **BR-050** A grant can only be created for a student that exists and belongs to the admin's own institution. — `src/services/grants.js:73-74`
  - Tested by: [TC-115](../../test-cases.md#tc-115), SR-70 (passed)
  - Also stated as: The student referenced must belong to the same institution as the actor creating the grant.
- **BR-051** A new student cannot be registered with a duplicate student ID, a taken username, or an email already registered at the same institution. — `src/services/students.js:40-42`
  - Tested by: [TC-132](../../test-cases.md#tc-132), [TC-133](../../test-cases.md#tc-133), [TC-134](../../test-cases.md#tc-134), SR-71 (passed)
- **BR-052** A transaction can only be reviewed by the institution that it belongs to. — `src/services/payments.js:189`
  - Tested by: [TC-144](../../test-cases.md#tc-144), SR-72 (passed)
- **BR-053** Credentials are filtered to only those with institutionId matching the resolved institution, sorted by issuedAt descending. — `src/routes/institution.js:164`
  - Tested by: SR-106 (not run)
- **BR-054** Grants are listed scoped to the resolved institution's id, ordered by a NEWEST_FIRST sort passed to the store. — `src/services/grants.js:53-55`
  - Tested by: SR-107 (not run)
- **BR-055** transactionView is called with audience 'institution', which includes student name/id and reveals reviewerUserId directly rather than 'Grants office'. — `src/services/views.js:89`, `src/services/views.js:80-82`
  - Tested by: SR-109 (not run)
- **BR-056** In transactionView, reviewedBy is 'TruSpend (automatic)' if reviewerUserId is 'system', otherwise the raw reviewerUserId when audience is 'institution' (else 'Grants office'). — `src/services/views.js:77-82`
  - Tested by: SR-111 (partly tested)
- **BR-057** Students, issued credentials, and grants are all scoped to the resolved institution's id. — `src/routes/institution.js:48-52`
  - Tested by: SR-113 (not run)
- **BR-058** Student info is included in each transaction view only when audience is 'institution' and a matching student record was found. — `src/services/views.js:89`
  - Tested by: SR-115 (not run)
- **BR-059** The credential's validUntil is the minimum of (now + 12 months) and the student's enrolmentUntil end-of-day, and issuance is blocked once the course end date has passed. — `src/vc/issuer.js:93-96`
  - Tested by: [TC-101](../../test-cases.md#tc-101), [TC-136](../../test-cases.md#tc-136) (not run)
  - Also stated as: The issued credential's validUntil ends at the student's recorded course end date, capped at 12 months from issuance, whichever is sooner.
- **BR-060** Revocation sets the bit at the credential's statusListIndex on the latest version of the institution's revocation status list, to keep concurrent revocations from each other's updates being lost. — `src/vc/issuer.js:189-194`
  - Tested by: SR-128 (passed)
- **BR-061** Newly created grants start in PENDING_ELIGIBILITY status. — `src/services/grants.js:126`
  - Tested by: SR-129 (not run)
- **BR-062** A status change to the grant's current status is rejected as a conflict. — `src/services/grants.js:383`
  - Tested by: [TC-123](../../test-cases.md#tc-123), [TC-210](../../test-cases.md#tc-210) (passed)
- **BR-063** A grant can only be moved to ACTIVE status if it is currently SUSPENDED. — `src/services/grants.js:384`
  - Tested by: [TC-124](../../test-cases.md#tc-124), [TC-211](../../test-cases.md#tc-211) (failed)
- **BR-064** When status is set to CLOSED or EXPIRED, pending reviews for that grant are cancelled via payments.cancelPendingReviewsLocked, with a reason noting closure or expiry. — `src/services/grants.js:386-388`
  - Tested by: SR-130 (not run)
  - Also stated as: When status becomes CLOSED or EXPIRED, pending reviews for the grant are cancelled via payments.cancelPendingReviewsLocked.
- **BR-065** The status change is submitted to a ledger ('UpdateGrantStatus') before being applied to the store. — `src/services/grants.js:385`
  - Tested by: SR-131 (not run)
- **BR-066** On any failure after writes have started, the handler compensates by revoking any issued credential and removing all created records in reverse order, so a failed signature/delivery cannot leave an unusable account. — `src/services/students.js:64-70`
  - Tested by: [TC-137](../../test-cases.md#tc-137) (not run)
- **BR-067** A transaction can only be reviewed while its status is PENDING_REVIEW; the status is re-read after an expiry check to account for expiry cancelling pending reviews. — `src/services/payments.js:191-194`
  - Tested by: [TC-145](../../test-cases.md#tc-145) (passed)
- **BR-068** On approval, the grant must be ACTIVE, not expired, and have sufficient available balance (including the already-held amount for this payment). — `src/services/payments.js:198-202`
  - Tested by: [TC-146](../../test-cases.md#tc-146), [TC-147](../../test-cases.md#tc-147), [TC-148](../../test-cases.md#tc-148) (passed)
- **BR-069** On approval, if the grant has an eligibility credential, its status must not be REVOKED. — `src/services/payments.js:203-211`
  - Tested by: [TC-149](../../test-cases.md#tc-149) (not run)
- **BR-070** The held amount on the grant is released (heldPaise reduced) regardless of outcome after the review is recorded on the ledger. — `src/services/payments.js:224`
  - Tested by: SR-132 (not run)
- **BR-071** If outcome is APPROVED, payment execution (execute()) is triggered immediately after the review is recorded. — `src/services/payments.js:233`
  - Tested by: SR-134 (not run)
- **BR-072** The response excludes the student field unless audience is 'institution' and a student record is found. — `src/services/views.js:89`
  - Tested by: SR-133 (not run)
- **BR-073** If the newly built policy hashes identically to the current policyHash, the update is rejected as a no-op. — `src/services/grants.js:146`
  - Tested by: [TC-228](../../test-cases.md#tc-228) (failed)
- **BR-074** Eligibility requirements (credentialType, trustedIssuerDids, requiredClaims, optionalClaims) are server-derived and appended to institution-supplied spending rules to build the full policy. — `src/consent/policy.js:73-78`
  - Tested by: SR-151 (not run)
- **BR-075** Spending rules are cross-validated: permittedCategories must not repeat, approvalRequiredCategories and categoryLimitsPaise keys must be within permittedCategories, riskApprovalThreshold must be below riskFlagThreshold, and approvalThresholdPaise (if set) must be below maxTransactionPaise. — `src/consent/policy.js:24-51`
  - Tested by: SR-152 (not run)

## Implementation notes

How the code is written. These are not business rules and have no BR id.

- Student lookups are batched via a single find query for all distinct studentIds referenced in the fetched credentials, then joined in-memory to build studentName. — `src/routes/institution.js:28-33`, `src/routes/institution.js:167-169`
- Student records for all grants' studentId values are bulk-fetched once and looked up per grant via a map. — `src/routes/institution.js:28-33`
- Store find query excludes HIDDEN fields and returns lean (plain) objects. — `src/store/store.js:64`, `src/store/store.js:64`
- Institution, student, transactions, and consent versions are fetched concurrently via Promise.all after the grant is resolved. — `src/routes/institution.js:91-96`
- Students and grants referenced by the pending transactions are fetched in parallel using distinct studentId and grantId sets. — `src/routes/institution.js:134-137`
- grantView is invoked with only (grant, institution, now) — no student argument — so grant.student is always undefined in this endpoint's response. — `src/routes/institution.js:142`, `src/services/views.js:6-50`
- Student records are looked up in bulk for all distinct studentId values present in the transaction list, and a lookup function is returned to map a studentId to its student record. — `src/routes/institution.js:28-33`
- Per-institution BBS issuer keys are cached/generated once and reused, with in-flight generation cached as a promise to avoid concurrent competing key generation. — `src/lib/keystore.js:62-81`
- Store update uses optimistic concurrency (_rev) with retry up to MAX_UPDATE_ATTEMPTS, backing off with jitter on conflicting concurrent writes. — `src/store/store.js:87-101`
- Status changes for a given grantId are serialized via a mutex keyed on grantId. — `src/services/grants.js:170-174`
- Grant-level mutex ensures reviews for the same grant are serialized. — `src/services/payments.js:190`, `src/lib/mutex.js:8-17`
- Policy update for a grant is serialized per-grantId via a mutex to prevent concurrent updates. — `src/services/grants.js:140-167`

## Not confirmed by the code check

Read from the code or by the reader, but the plain-code check could not confirm it. It is not written as a fact.

- the rule "institution/grant-no-duplicate-open-program": its cited lines do not hold what it says (it cites 'src/services/grants.js:11', 'src/services/grants.js:76-81').
- the rule "institution/institution-admin-only" ('src/routes/middleware.js:27-34'): the rule check did not confirm it: the check answered "partly": This is a generic role-check middleware, not evidence it is applied specifically to student/grant/transaction routes with institution_admin only..
- the rule "institution/institution-admin-only": its cited lines do not hold what it says (it cites 'src/routes/middleware.js:27-34').
- the rule "institution/institution-must-exist": its cited lines do not hold what it says (it cites 'src/services/grants.js:35-39').
- the rule "institution/no-credential-past-course-end" ('src/vc/issuer.js:94-95'): the rule check did not confirm it: the check answered "partly": The check and error message refer to an 'identity credential', not the 'eligibility credential' the rule describes..
- BR-054's citation of 'src/routes/institution.js:83': the line that states the rule is not there, so that citation is not shown.
- a rule read for 'GET /api/institution/grants/{grantId}' ('src/services/grants.js:42-43'): number(s) 404 not on the cited lines.
- a rule read for 'GET /api/institution/overview' ('src/services/payments.js:32-34'): number(s) 8 not on the cited lines.
- a rule read for 'GET /api/institution/overview' ('src/services/audit.js:46'): the rule check did not confirm it: the check answered "no": The cited line only filters grants by permitted category; the comment stating the rule is on line 45, not the cited line 46..
- a rule read for 'GET /api/institution/students' ('src/routes/institution.js:55'): number(s) 1 not on the cited lines.
- a rule read for 'GET /api/institution/transactions' ('src/services/payments.js:32-34'): the rule check did not confirm it: the check answered "no": listForInstitution accepts an optional limit parameter, contradicting the claim that it's called without one..
- a rule read for 'POST /api/institution/credentials/{credentialId}/revoke' ('src/routes/institution.js:188'): number(s) 404 not on the cited lines.
- a rule read for 'POST /api/institution/grants' ('src/services/grants.js:75'): number(s) 400 not on the cited lines.
- a rule read for 'POST /api/institution/grants' ('src/services/grants.js:76-81'): number(s) 1, 409 not on the cited lines.
- a rule read for 'POST /api/institution/grants/{grantId}/status' ('src/services/grants.js:42-43'): the rule check did not confirm it: the check answered "partly": This shows the institutionId match check for retrieval, but the cited lines are about getForInstitution, not specifically about status-c.
- a rule read for 'POST /api/institution/students' ('src/services/students.js:36'): the rule check did not confirm it: the check answered "partly": Mutex key is a global literal 'student-registration', not keyed per institution, so it serializes across all institutions rather than pe.
- the flow "institution/grant-lifecycle-create-then-change-status": its cited lines do not hold what it says (it cites 'src/routes/institution.js:110-128').
- the flow "institution/institution-dashboard-view": its cited lines do not hold what it says (it cites 'src/routes/institution.js:35-44', 'src/routes/institution.js:46-74').
- the flow "institution/institution-grant-overview": its cited lines do not hold what it says (it cites 'src/routes/institution.js:80-108').
- the flow "institution/institution-review-queue": its cited lines do not hold what it says (it cites 'src/routes/institution.js:130-172').
- the flow "institution/issue-and-revoke-credential": its cited lines do not hold what it says (it cites 'src/routes/institution.js:174-191').
- the flow "institution/payment-review-to-execution": its cited lines do not hold what it says (it cites 'src/services/payments.js:187-236').
- the flow "institution/student-registration-then-grant": its cited lines do not hold what it says (it cites 'src/routes/institution.js:76-78', 'src/routes/institution.js:110-114').
- the flow "institution/update-policy-then-view-transactions": its cited lines do not hold what it says (it cites 'src/routes/institution.js:116-152').
- a question the model left open (institution/unknown-available-paise-calculation): How is availablePaise(grant) calculated (which fields it sums/subtracts) — not shown in this call's code slices?.
- a question the model left open (institution/unknown-grant-status-valid-transitions): What are the full valid status-transition rules in applyStatusLocked beyond 'cannot set same status' and 'ACTIVE requires SUSPENDED' (code not shown in this call)?.
- a question the model left open (institution/unknown-institutionof-currentuser-401): The expected_behaviour lists a 401 'via institutionOf → currentUser → unauthorised: !user' for reviews/credentials/grants list endpoints distinct from the requireRole 401, but currentUser's own definition/condition is not shown in this call's code — what stored state or request value makes currentUs.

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

## User flows

- As an institution admin, I can change a grant's status (activate, suspend, close) so that I control whether the student can keep spending. — `src/routes/institution.js:123-128`
- As an institution admin, I can create a spending grant for a student so that the student can use funds under a defined policy. — `src/routes/institution.js:110-114`
- As an institution admin, I can register a new student with a login and identity credential so that the student can access the platform. — `src/routes/institution.js:76-78`
- As an institution admin, I can view my institution's overview with grant summary and recent transactions so that I can monitor my institution's grant activity. — `src/routes/institution.js:35-44`
- As an institution admin, I can approve or reject a student's pending transaction so that the student's payment proceeds or is rejected. — `src/routes/institution.js:154-159`
- As an institution admin, I can list my institution's students with their credential and grant status so that I can track each student's enrolment and funding. — `src/routes/institution.js:46-74`
- As an institution admin, I can issue an eligibility verifiable credential for one of my students so that they can later prove enrolment eligibility. — `src/routes/institution.js:174-182`
- As an institution admin, I can list issued eligibility credentials for my institution with student names so that I can audit credential issuance. — `src/routes/institution.js:162-172`
- As an institution admin, I can list all grants for my institution so that I can see their status and student details. — `src/routes/institution.js:80-86`
- As an institution admin, I can list all transactions for my institution so that I can monitor grant spending. — `src/routes/institution.js:147-152`
- As an institution admin, I can list my institution's pending transaction reviews with their grant context so that I can act on them. — `src/routes/institution.js:130-145`
- As an institution admin, I can revoke a previously issued eligibility credential so that it can no longer be used. — `src/routes/institution.js:184-191`
- As an institution admin, I can update the spending policy on a grant so that new rules govern future payments against it. — `src/routes/institution.js:116-121`
- As an institution admin, I can view a single grant belonging to my institution with its transactions and consent version history so that I can review its full history. — `src/routes/institution.js:88-108`

## Questions for the team

- [OQ-02](../open-questions.md#oq-02) (Team Lead): Which team owns each module?
- [OQ-03](../open-questions.md#oq-03) (Tech Lead): Which areas are fragile or must not be touched, and what debt is known?
- [OQ-07](../open-questions.md#oq-07) (PM): What is the module "institution" responsible for, in one sentence?
- [OQ-26](../open-questions.md#oq-26) (PM): The expected_behaviour lists a 404 'Institution not found' via institutionOf → ctx.grants.institution → notFound, but the code shown for institutionOf only calls ctx.grants.institution(currentUser(res).institutionId) without showing that function's body — what condition in storage causes it to retur
- [OQ-27](../open-questions.md#oq-27) (PM): How would a caller of POST /api/institution/credentials cause format to be 'vc+sd-jwt' (the legacy path) since the handler always calls issueEligibilityCredential without passing a format option?
