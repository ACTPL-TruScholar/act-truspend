<img src="assets/truspend-mark.svg" alt="TruSpend" width="44">

# TruSpend architecture

## Layers

| Layer | Responsibility | Implementation |
|---|---|---|
| Interfaces | Student, institution and sponsor/auditor views | `apps/web` (React) |
| Identity | Issue and verify student identity/eligibility with minimum disclosure | `services/api/src/vc`: W3C VC Data Model 2.0 with BBS `bbs-2023` Data Integrity proofs (BLS12-381), Bitstring Status List revocation and holder binding; legacy SD-JWT verification remains supported |
| Consent | Grant rules: purposes, limits, validity, approval requirements; student consent notice | `services/api/src/consent` |
| Risk | Transaction-level risk score and explanation | `services/guardian-ai` (rules + Isolation Forest) |
| Decision | Combine consent results and risk into one outcome | `services/api/src/decision` |
| Payments | Execute approved payments | `services/api/src/payments`: a `PaymentRail` interface with a simulated UPI PSP |
| Trust layer | Shared, tamper-evident record of trust events | `network/chaincode/truspend` (JavaScript chaincode on DRUNIX / Fabric 2.5), `network/truspend-network` (local two-organisation network on the official DRUNIX images) and `services/api/src/ledger` (Fabric Gateway client + local simulator running the same chaincode) |
| Off-chain data | Personal data, full records, credentials | MongoDB (database `TruSpend`): Mongoose models in `services/api/src/db/models`, accessed through `services/api/src/store` |

## Grant lifecycle

```mermaid
sequenceDiagram
  autonumber
  participant A as Institution admin
  participant API as TruSpend API
  participant L as DRUNIX
  participant S as Student wallet
  participant G as AI-Powered Risk Intelligence
  participant U as UPI (PSP)

  A->>API: Create grant (amount, validity, rules)
  API->>L: CreateGrant(beneficiaryRef, amount, validity, policyHash)
  S->>API: Request eligibility challenge
  API-->>S: nonce, audience, requested claims, consent notice
  S->>API: Aadhaar offline proof (UIDAI-signed) + Aadhaar consent
  API->>API: OVSE: UIDAI signature, proof age, name and DOB match registrar record; keep only result hash
  S->>API: BBS derived credential (2 claims) + holder binding + consent accepted
  API->>L: GetIssuer(did): trusted key
  API->>API: Verify signature, disclosures, key binding, status list, criteria
  API->>L: ActivateGrant(presentationHash, issuerDid, termsHash, identityCheck)
  S->>API: Preview ₹2,000 to merchant VPA (nothing recorded)
  API->>G: Transaction features (no identity)
  G-->>API: risk score, signals
  API-->>S: outcome + risk score → student confirms
  S->>API: Pay ₹2,000 to merchant VPA
  API->>API: Consent rules (purpose, limits, balance, credential status)
  API->>G: Transaction features (no identity)
  G-->>API: risk score, signals, anomaly contributors
  API->>L: RecordDecision(decision, riskScore, reasonCodes, decisionHash)
  API->>U: Pay from the institution's grant account
  U-->>API: SUCCESS, RRN
  API->>L: RecordUtilisation(paymentRefHash) → balance
```

Payments that need review are held off-chain, so the held amount cannot be spent twice, until an administrator decides. The review is recorded with `RecordReview` before any payment.

## On-chain and off-chain data

| On DRUNIX | Off-chain only |
|---|---|
| Grant ID, programme ref, institution ID | Student name, ID, email, date of birth |
| `beneficiaryRef` = HMAC(pseudonym key, institution + student) | Full credential and unrequested attributes |
| Amount, validity, status, utilised amount | Disclosed claim values (kept off-chain for the institution) |
| Consent version + policy hash | Full policy JSON (hash anchored) |
| Presentation hash, issuer DID, consent notice hash | Presentation and consent text |
| Decision outcome, amount, purpose, merchant ID, risk score, reason codes, decision hash | Full decision record with explanations |
| Review outcome, pseudonymous reviewer ref, note hash | Review note |
| Payment reference hash, balance after | UPI RRN and transaction ID |
| Trusted issuers and their public keys | Issuer private keys |

The audit view recomputes each hash from the off-chain record and compares it with the chain (`GET /api/audit/transactions/:txnRef/verify`, `GET /api/audit/grants/:grantId`).

## Decision precedence

`REJECTED` > `FLAGGED` > `APPROVAL_REQUIRED` > `APPROVED`

| Source | Effect | Examples |
|---|---|---|
| Consent rules | Reject | `CATEGORY_NOT_PERMITTED`, `MERCHANT_PURPOSE_MISMATCH`, `EXCEEDS_TRANSACTION_LIMIT`, `INSUFFICIENT_BALANCE`, `CATEGORY_LIMIT_EXCEEDED`, `DAILY_LIMIT_REACHED`, `GRANT_NOT_ACTIVE`, `GRANT_EXPIRED`, `CREDENTIAL_REVOKED`, `MERCHANT_BLOCKED` |
| Consent rules | Approval | `ABOVE_APPROVAL_THRESHOLD`, `CATEGORY_REQUIRES_APPROVAL`, `MERCHANT_UNVERIFIED`, `MERCHANT_UNREGISTERED`, `CREDENTIAL_STATUS_UNKNOWN` |
| AI-Powered Risk Intelligence | Flag | `RISK_FLAGGED` (score ≥ `riskFlagThreshold`, default 60) |
| AI-Powered Risk Intelligence | Approval | `RISK_ELEVATED` (score ≥ `riskApprovalThreshold`, default 30) |
| System | Approval | `RISK_ASSESSMENT_UNAVAILABLE` (fail safe) |
| DRUNIX | Reject | `LEDGER_REJECTED` (the chaincode refused an approval, e.g. balance or expiry) |

Rule rejections skip AI-Powered Risk Intelligence entirely. AI-Powered Risk Intelligence receives only transaction features computed from the grant's own history; see [guardian-ai.md](guardian-ai.md).

## Verifiable credential details

- **Registration:** An institution administrator records a student's identity/contact details, course, enrolment dates and eligibility. The API creates an account with an individually salted scrypt password hash, a wallet, and its first BBS VC. Failed credential delivery compensates registration writes. Existing demo accounts retain the shared demo password.
- **Format:** New VCDM 2.0 credentials use `DataIntegrityProof` with `cryptosuite: bbs-2023` and a persisted BLS12-381 issuer key. The issuer gives the holder a base proof; the holder derives a randomised proof containing only selected attributes. The verifier accepts a derived proof, not a base proof. Credentials are valid for at most one year and no later than the recorded course end. Old SD-JWT wallet entries are preserved and remain verifiable.
- **Holder binding:** `credentialSubject.id` is the wallet's `did:jwk`. The BBS presentation header includes the verifier nonce and audience. An additional Ed25519 JWT, signed by the holder, binds those values and a canonical hash of the exact derived credential. Each challenge is single-use and expires after 5 minutes.
- **Revocation:** W3C Bitstring Status List with 131,072 entries (GZIP, multibase) at random indices, published as a signed `BitstringStatusListCredential`. It is re-checked before every payment and every approval.
- **Trust anchors:** issuer DIDs, Ed25519 public keys and BBS public Multikeys live in the DRUNIX issuer registry (`RegisterIssuer`). A signed key attestation links the BBS public key to the existing on-ledger Ed25519 key, supporting older registries without replacing their history. If a BBS key is present on-chain, it must match too. JSON-LD contexts are pinned locally; credentials cannot trigger arbitrary network fetches. Historical local-ledger registrations are normalised during replay without rewriting signed blocks.
- **Wallet UI:** Credentials remain visible without a grant. The student can inspect all attributes, proof metadata and signed JSON, or download the VC. Status refreshes on focus, via Refresh, and every 15 seconds while visible; revoked and expired credentials are not chosen for new eligibility proofs.

## Security controls

| Area | Control |
|---|---|
| Authentication | HS256 session token in an HttpOnly, SameSite=Strict cookie (Bearer accepted for API clients); 8-hour expiry; individually scrypt-hashed new student passwords, shared password for demo accounts; login rate limit |
| CSRF | SameSite=Strict, plus JSON-only content type on state-changing requests |
| Authorisation | Role checks per router; every query is scoped to the caller's student, institution or sponsored institutions |
| Input validation | zod strict schemas on every endpoint; strict validation in the chaincode and its mirror |
| Concurrency | Per-grant mutex around decisions, reviews and status changes; the ledger re-checks the balance |
| Secrets | Generated into `.data/keys.json` (mode 0600, gitignored) in development; production requires `SESSION_SECRET` and `PSEUDONYM_KEY` from the environment |
| Logging | Structured JSON; secrets, presentations and free text are redacted; no request bodies |
| Headers | helmet defaults, including CSP |
| Failure handling | AI-Powered Risk Intelligence down → human approval; DRUNIX down → payment refused (503); payment settled but utilisation not recorded → logged for reconciliation |

## Production gaps

1. Integrate a real PSP or sponsor bank for UPI (delegated payments), with KYC and settlement handled by regulated participants.
2. Use a device wallet (OpenID4VP) instead of the server-side simulated wallet; keep issuer keys in an HSM or KMS.
3. Run MongoDB as a managed, authenticated service with encryption at rest, backups, field-level encryption for personal data and a retention policy.
4. Move from the local two-organisation network (`network/truspend-network`) to the hosted DRUNIX channel, with real organisations' CAs, production-grade orderers (three or more Raft nodes) and more than one Lite Peer and Validation Service per organisation.
5. Add a block event listener to build the audit index (the Fabric adapter indexes on submit only).
6. Govern AI-Powered Risk Intelligence: real consented data, bias and drift monitoring, and periodic threshold review.
7. Complete legal, DPDP, security (VAPT) and regulatory review.
