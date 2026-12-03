import { Schema } from 'mongoose';
import { GRANT_CATEGORIES, MERCHANT_CATEGORIES } from '../../domain/categories.js';
import { embeddedOptions, hexHash, modelOptions, paise, recordId, requiredString, revision, timestamp } from './common.js';

export const TRANSACTION_STATUSES = ['PENDING_REVIEW', 'REJECTED', 'PROCESSING', 'COMPLETED', 'PAYMENT_FAILED'];
export const DECISION_OUTCOMES = ['APPROVED', 'FLAGGED', 'APPROVAL_REQUIRED', 'REJECTED'];

/** The payee as resolved from the merchant registry at payment time. */
const transactionMerchantSchema = new Schema(
  {
    /** Null when the payee is not in the registry. */
    id: { type: String, default: undefined },
    name: requiredString,
    vpa: requiredString,
    mcc: { type: String, default: undefined },
    category: { type: String, enum: [...MERCHANT_CATEGORIES, null], default: undefined },
    verified: { type: Boolean, required: true },
    registeredDays: { type: Number, min: 0, default: undefined },
  },
  embeddedOptions,
);

const decisionReasonSchema = new Schema(
  {
    code: requiredString,
    source: { type: String, required: true, enum: ['CONSENT', 'GUARDIAN_AI', 'ELIGIBILITY', 'SYSTEM'] },
    effect: { type: String, required: true, enum: ['PASS', 'INFO', 'APPROVAL', 'FLAG', 'REJECT'] },
    message: requiredString,
  },
  embeddedOptions,
);

/** The off-chain decision record. Its canonical hash is anchored on DRUNIX as `decisionHash`. */
const decisionRecordSchema = new Schema(
  {
    txnRef: requiredString,
    grantId: requiredString,
    amountPaise: paise(),
    category: { type: String, required: true, enum: GRANT_CATEGORIES },
    merchantId: requiredString,
    merchantVpa: requiredString,
    outcome: { type: String, required: true, enum: DECISION_OUTCOMES },
    reasons: { type: [decisionReasonSchema], required: true },
    /** AI-Powered Risk Intelligence score, or null when AI-Powered Risk Intelligence was not consulted or unavailable. */
    riskScore: { type: Number, min: 0, max: 100, default: undefined },
    riskModelVersion: { type: String, default: undefined },
    consentVersion: { type: Number, required: true, min: 1 },
    policyHash: hexHash,
    decidedAt: timestamp(),
  },
  embeddedOptions,
);

const decisionSchema = new Schema(
  {
    record: { type: decisionRecordSchema, required: true },
    summary: requiredString,
    /** AI-Powered Risk Intelligence's assessment exactly as returned (score, signals, anomaly contributors), or null. */
    risk: { type: Schema.Types.Mixed, default: undefined },
    riskUnavailableReason: String,
    decisionHash: hexHash,
    ledgerTxId: requiredString,
  },
  embeddedOptions,
);

/** The institution's review of a held payment. */
const reviewSchema = new Schema(
  {
    outcome: { type: String, required: true, enum: ['APPROVED', 'REJECTED'] },
    reviewerUserId: requiredString,
    note: requiredString,
    reviewedAt: timestamp(),
    ledgerTxId: requiredString,
  },
  embeddedOptions,
);

/** Outcome on the UPI rail (simulated PSP in this prototype). */
const paymentSchema = new Schema(
  {
    rail: { type: String, required: true, enum: ['UPI_SIMULATED'] },
    status: { type: String, required: true, enum: ['SUCCESS', 'FAILED'] },
    payerVpa: requiredString,
    payeeVpa: requiredString,
    /** UPI retrieval reference number. */
    rrn: String,
    upiTxnId: String,
    completedAt: timestamp(),
    failureReason: String,
    /** SHA-256 of rrn:upiTxnId, anchored on DRUNIX with the utilisation. */
    paymentRefHash: { ...hexHash, required: false },
    /** Missing if the payment settled but DRUNIX could not record it (needs reconciliation). */
    ledgerTxId: String,
  },
  embeddedOptions,
);

/** A payment request against a grant, from decision to settlement. `id` is the txnRef. */
export const transactionSchema = new Schema(
  {
    id: recordId,
    _rev: revision,
    grantId: requiredString,
    studentId: requiredString,
    institutionId: requiredString,
    merchant: { type: transactionMerchantSchema, required: true },
    amountPaise: paise(),
    category: { type: String, required: true, enum: GRANT_CATEGORIES },
    note: String,
    status: { type: String, required: true, enum: TRANSACTION_STATUSES },
    decision: { type: decisionSchema, required: true },
    review: reviewSchema,
    payment: paymentSchema,
    createdAt: timestamp(),
    updatedAt: timestamp(),
  },
  { ...modelOptions, collection: 'transactions' },
);

transactionSchema.index({ grantId: 1, createdAt: -1 });
transactionSchema.index({ institutionId: 1, createdAt: -1 });
transactionSchema.index({ institutionId: 1, status: 1 });
