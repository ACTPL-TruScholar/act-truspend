// Shapes returned by the TruSpend API (services/api/src/services/views.js).

export type Role = 'student' | 'institution_admin' | 'auditor';

export interface SessionUser {
  id: string;
  username: string;
  displayName: string;
  role: Role;
  institutionId: string | null;
  studentId: string | null;
  organisation: string | null;
}

export type GrantCategory = 'ONLINE_COURSE' | 'CERTIFICATION' | 'EXAM_FEE' | 'BOOKS' | 'LEARNING_RESOURCES';
export type GrantStatus = 'PENDING_ELIGIBILITY' | 'ACTIVE' | 'SUSPENDED' | 'CLOSED' | 'EXPIRED';
export type DecisionOutcome = 'APPROVED' | 'FLAGGED' | 'APPROVAL_REQUIRED' | 'REJECTED';
export type TransactionStatus = 'PENDING_REVIEW' | 'REJECTED' | 'PROCESSING' | 'COMPLETED' | 'PAYMENT_FAILED';

export interface SpendingRules {
  permittedCategories: GrantCategory[];
  maxTransactionPaise: number;
  approvalThresholdPaise: number | null;
  categoryLimitsPaise: Partial<Record<GrantCategory, number>>;
  approvalRequiredCategories: GrantCategory[];
  merchantRule: 'VERIFIED_ONLY' | 'REVIEW_UNVERIFIED';
  blockedMerchantIds: string[];
  maxTransactionsPerDay: number;
  riskApprovalThreshold: number;
  riskFlagThreshold: number;
}

export interface ConsentPolicy extends SpendingRules {
  eligibility: {
    credentialType: string;
    trustedIssuerDids: string[];
    requiredClaims: Record<string, unknown>;
    optionalClaims: string[];
  };
}

export interface VerificationCheck {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface Grant {
  id: string;
  programName: string;
  programRef: string;
  status: GrantStatus;
  statusReason: string | null;
  institution: { id: string; name: string; shortName: string };
  sponsorName: string;
  amountPaise: number;
  utilisedPaise: number;
  heldPaise: number;
  availablePaise: number;
  validFrom: string;
  validUntil: string;
  daysRemaining: number;
  consentVersion: number;
  policyHash: string;
  policy: ConsentPolicy;
  eligibility: {
    verifiedAt: string;
    issuerDid: string;
    disclosedClaims: Record<string, unknown>;
    checks: VerificationCheck[];
    /** Aadhaar offline verification (OVSE); null on grants activated before it was required. */
    identity: { method: 'AADHAAR_OVSE'; provider: string; verifiedAt: string; resultHash: string } | null;
  } | null;
  studentConsent: { termsVersion: string; termsHash: string; acceptedAt: string; withdrawnAt?: string } | null;
  beneficiaryRef: string;
  ledger: { createdTxId: string; activatedTxId?: string };
  createdAt: string;
  updatedAt: string;
  student?: { id: string; name: string; programme: string; yearOfStudy: number };
}

export interface DecisionReason {
  code: string;
  source: 'CONSENT' | 'GUARDIAN_AI' | 'ELIGIBILITY' | 'SYSTEM';
  effect: 'PASS' | 'INFO' | 'APPROVAL' | 'FLAG' | 'REJECT';
  message: string;
}

export interface RiskAssessment {
  risk_score: number;
  risk_level: 'LOW' | 'MEDIUM' | 'HIGH';
  signals: { code: string; severity: 'LOW' | 'MEDIUM' | 'HIGH'; points: number; message: string }[];
  anomaly: {
    score: number;
    is_anomalous: boolean;
    points: number;
    contributors: { feature: string; value: number; typical_range: [number, number]; message: string }[];
  };
  summary: string;
  model_version: string;
  assessed_at: string;
}

export interface Transaction {
  id: string;
  grantId: string;
  status: TransactionStatus;
  merchant: {
    id: string | null;
    name: string;
    vpa: string;
    mcc: string | null;
    category: string | null;
    verified: boolean;
    registeredDays: number | null;
  };
  amountPaise: number;
  category: GrantCategory;
  note: string | null;
  decision: {
    outcome: DecisionOutcome;
    summary: string;
    reasons: DecisionReason[];
    risk: RiskAssessment | null;
    riskUnavailableReason: string | null;
    consentVersion: number;
    decidedAt: string;
    decisionHash: string;
    ledgerTxId: string;
  };
  review: { outcome: 'APPROVED' | 'REJECTED'; note: string; reviewedAt: string; reviewedBy: string; ledgerTxId: string } | null;
  payment: {
    rail: string;
    status: 'SUCCESS' | 'FAILED';
    payerVpa: string;
    payeeVpa: string;
    rrn?: string;
    upiTxnId?: string;
    completedAt: string;
    failureReason?: string;
    paymentRefHash?: string;
    ledgerTxId?: string;
  } | null;
  createdAt: string;
  updatedAt: string;
  student?: { id: string; name: string };
}

export interface Merchant {
  id: string;
  name: string;
  vpa: string;
  mcc: string;
  category: string;
  verified: boolean;
  registeredOn: string;
  city: string;
}

export interface Meta {
  categories: { code: GrantCategory; label: string }[];
  categoryLabels: Record<string, string>;
  defaultRules: SpendingRules;
  ledger: { mode: 'local' | 'fabric'; network: string };
  paymentRail: string;
  demoResetEnabled: boolean;
}

export interface WalletCredential {
  credentialId: string;
  format: 'bbs-2023' | 'vc+sd-jwt';
  verifiableCredential?: {
    id: string;
    credentialSubject: Record<string, unknown>;
    credentialStatus: Record<string, unknown>;
    proof: { type: string; cryptosuite: string; verificationMethod: string; proofValue: string; proofPurpose: string };
    [key: string]: unknown;
  };
  types: string[];
  issuer: { id: string; name: string };
  validFrom: string;
  validUntil: string;
  receivedAt: string;
  claims: { name: string; value: unknown }[];
  status: 'ACTIVE' | 'REVOKED' | 'UNKNOWN';
  revokedAt: string | null;
  revocationReason: string | null;
}

export interface ProgrammeSummary {
  grants: { total: number; byStatus: Record<string, number> };
  committedPaise: number;
  utilisedPaise: number;
  heldPaise: number;
  availablePaise: number;
  byCategory: { category: GrantCategory; label: string; utilisedPaise: number; count: number; grantedPaise: number; grants: number }[];
  decisions: Record<DecisionOutcome, number>;
  reviews: { pending: number; approved: number; rejected: number };
  payments: { completed: number; failed: number };
  programmes: { programRef: string; programName: string; grants: number; committedPaise: number; utilisedPaise: number }[];
}

export interface LedgerEvent {
  txId: string;
  blockNumber: number | null;
  blockHash: string | null;
  timestamp: string;
  fn: string;
  eventType: string;
  grantId: string | null;
  txnRef: string | null;
  args: unknown;
  data: unknown;
}

export interface IntegrityReport {
  mode: 'local' | 'fabric';
  verified: boolean;
  blockCount: number | null;
  headHash: string | null;
  checkedAt: string;
  brokenAt?: { blockNumber: number; reason: string };
  note?: string;
}

/** GET /api/health: what the API can reach right now. */
export interface Health {
  status: 'ok' | 'degraded';
  time: string;
  ledger: { mode: 'local' | 'fabric'; network: string; reachable: boolean };
  database: { reachable: boolean };
  guardianAi: { reachable: boolean; modelVersion?: string | null };
  paymentRail: string;
}

/** GET /api/audit/blocks: block headers of the local ledger (null on a DRUNIX network). */
export interface BlockSummary {
  blockNumber: number;
  timestamp: string;
  hash: string;
  prevHash: string;
  dataHash: string;
  txId: string;
  fn: string;
  eventType: string;
  endorsedBy: string;
}

/** The checks a payment would get right now; nothing is recorded or paid. */
export interface PaymentPreview {
  outcome: DecisionOutcome;
  summary: string;
  reasons: DecisionReason[];
  risk: RiskAssessment | null;
  riskUnavailableReason: string | null;
  merchant: { name: string | null; vpa: string; verified: boolean };
  amountPaise: number;
  category: GrantCategory;
}
