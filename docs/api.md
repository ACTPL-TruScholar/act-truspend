<img src="assets/truspend-mark.svg" alt="TruSpend" width="44">

# TruSpend API

Base path `/api`. JSON in and out; amounts are integer **paise** (₹1 = 100 paise). State-changing requests must send `Content-Type: application/json`.

Errors look like `{ "error": { "code": "…", "message": "…", "details": … } }`. Validation errors (400) list `{ path, message }` in `details`. Ledger refusals come back as `LEDGER_<CODE>` with status 409, 404 or 403; status 503 means DRUNIX is unavailable.

## Auth

| Method | Path | Notes |
|---|---|---|
| POST | `/auth/login` | `{ username, password, issueBearerToken? }`. Sets the HttpOnly session cookie; `issueBearerToken: true` also returns `token` for scripts. |
| POST | `/auth/logout` | Clears the cookie |
| GET | `/auth/me` | Current user, or 401 |

## Shared (any signed-in role)

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | Public. `status` (`ok` or `degraded`); whether DRUNIX answers a read-only query (`ledger.reachable`), MongoDB is connected (`database.reachable`) and AI-Powered Risk Intelligence is reachable; payment rail. The web app shows this in its header. |
| GET | `/meta` | Categories, labels, default rules, ledger info |
| GET | `/merchants` | Merchant registry (synthetic) |
| GET | `/issuer/:institutionId/did.json` | Public. Issuer DID document |
| GET | `/issuer/:institutionId/status/1` | Public. Signed revocation status list (`application/vc+jwt`) |

## Student

| Method | Path | Body / notes |
|---|---|---|
| GET | `/student/overview` | Profile, grants, wallet credentials |
| GET | `/student/grants/:grantId` | Grant and its payments |
| POST | `/student/grants/:grantId/eligibility/request` | Returns `{ challengeId, nonce, audience, claims[], terms, identity }`; `identity` says Aadhaar offline verification (OVSE) is required |
| POST | `/student/grants/:grantId/eligibility/identity` | `{ challengeId, aadhaarConsent, proof }` → `{ identity: { passed, verifiedAt, resultHash, checks[] } }`. Checks UIDAI's signature, the proof's age (72 hours at most) and the name and date of birth against the registrar record. Activation fails unless this passed for the same challenge. The proof is not stored. |
| POST | `/student/aadhaar/sample-proof` | Prototype only (simulated UIDAI): `{ scenario: MATCH \| NAME_MISMATCH \| DOB_MISMATCH \| STALE }` → `{ proof }`, a sample offline proof signed by the simulated UIDAI |
| POST | `/student/wallet/present` | `{ credentialId, disclose[], nonce, audience }` → `{ presentation }` (simulated wallet) |
| POST | `/student/grants/:grantId/eligibility/verify` | `{ challengeId, presentation, consentAccepted, termsHash }` → `{ grant, verification }`; on failure: 422 `ELIGIBILITY_NOT_VERIFIED` with `details.verification.checks` |
| POST | `/student/grants/:grantId/payments/preview` | Same body → 200 `{ preview: { outcome, summary, reasons, risk, merchant, … } }`. Runs the rules and AI-Powered Risk Intelligence only: nothing is recorded on DRUNIX or paid |
| POST | `/student/grants/:grantId/payments` | `{ merchantVpa, amountPaise, category, note? }` → 201 `{ transaction, grant }` |
| POST | `/student/grants/:grantId/withdraw-consent` | Closes the grant (or declines a pending one) |

## Institution (`institution_admin`)

| Method | Path | Body / notes |
|---|---|---|
| GET | `/institution/overview` | KPIs, summary, recent payments |
| GET | `/institution/students` | Roster, credential status, grants |
| POST | `/institution/students` | Register a student, create a personal login, issue a BBS VC and deliver it to the wallet; returns 201 `{ student, credential, login: { username } }` |
| GET | `/institution/grants` | All grants |
| GET | `/institution/grants/:grantId` | Grant, payments, consent versions |
| POST | `/institution/grants` | `{ studentId, programName, amountPaise, validityMonths, rules }` |
| PUT | `/institution/grants/:grantId/policy` | `{ rules }` → new consent version on DRUNIX |
| POST | `/institution/grants/:grantId/status` | `{ status: ACTIVE \| SUSPENDED \| CLOSED, reason }` |
| GET | `/institution/reviews` | Payments awaiting approval |
| GET | `/institution/transactions` | All payments |
| POST | `/institution/transactions/:txnRef/review` | `{ outcome: APPROVED \| REJECTED, note }` |
| GET | `/institution/credentials` | Issued credentials |
| POST | `/institution/credentials` | `{ studentId }`: issue a new BBS (`bbs-2023`) credential into the student's wallet; existing credentials are retained |
| POST | `/institution/credentials/:credentialId/revoke` | `{ reason }` |
| POST | `/dev/reset` | Reset demo data (development only) |

Student registration body (`institutionId` comes from the signed-in administrator):

```json
{
  "studentId": "STU-1004",
  "givenName": "Asha",
  "familyName": "Sharma",
  "email": "asha@students.example",
  "dateOfBirth": "2005-04-18",
  "phone": "+91 9876543210",
  "programme": "B.Tech Computer Science",
  "department": "Computer Science",
  "yearOfStudy": 2,
  "enrolmentFrom": "2025-08-01",
  "enrolmentUntil": "2029-07-31",
  "enrolmentStatus": "ACTIVE",
  "learningGrantEligible": true,
  "scholarshipCategory": "General",
  "username": "asha.sharma",
  "password": "example-student-password"
}
```

`phone` and `department` are optional. Dates must be real calendar dates, birth must precede enrolment, course end must follow course start and cannot be in the past. Username is 3–64 letters/digits/dots/underscores/hyphens; password is 8–128 characters. Duplicate student IDs, login usernames (case-insensitive), or email addresses within the institution return 409. Passwords/hashes are never returned. New accounts do not accept the shared demo password.

Student wallet entries include `format`, all `claims`, and (for BBS) the full `verifiableCredential`. Revocation status, date and reason accompany the entry. BBS presentations are JSON-encoded strings `{ format: "bbs-2023", verifiableCredential: <derived credential>, holderBinding: <JWT> }`; unselected personal attributes do not appear in the derived credential. Legacy SD-JWT presentation strings are still accepted.

`rules` (spending rules):

```json
{
  "permittedCategories": ["ONLINE_COURSE", "CERTIFICATION", "EXAM_FEE", "BOOKS", "LEARNING_RESOURCES"],
  "maxTransactionPaise": 500000,
  "approvalThresholdPaise": 300000,
  "categoryLimitsPaise": { "BOOKS": 300000 },
  "approvalRequiredCategories": ["LEARNING_RESOURCES"],
  "merchantRule": "REVIEW_UNVERIFIED",
  "blockedMerchantIds": [],
  "maxTransactionsPerDay": 5,
  "riskApprovalThreshold": 30,
  "riskFlagThreshold": 60
}
```

## Audit (`auditor`, `institution_admin`)

Scope: administrators see their own institution; auditors see the institutions their organisation sponsors.

| Method | Path | Notes |
|---|---|---|
| GET | `/audit/summary` | Programme aggregates (no personal data) |
| GET | `/audit/events?grantId=&txnRef=&eventType=&limit=` | Ledger events, newest first |
| GET | `/audit/blocks?limit=` | Block headers (local ledger only) |
| GET | `/audit/integrity` | Hash-chain and endorsement verification |
| GET | `/audit/transactions/:txnRef/verify` | Recompute off-chain hashes and compare with DRUNIX |
| GET | `/audit/grants/:grantId` | On-chain grant, history, decisions, reconciliation checks |
