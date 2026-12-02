import { Schema } from 'mongoose';
import { embeddedOptions, hexHash, modelOptions, paise, recordId, requiredString, revision, timestamp } from './common.js';
import { consentPolicySchema } from './consent-policy.js';

export const GRANT_STATUSES = ['PENDING_ELIGIBILITY', 'ACTIVE', 'SUSPENDED', 'CLOSED', 'EXPIRED'];

export const verificationCheckSchema = new Schema(
  {
    id: requiredString,
    label: requiredString,
    passed: { type: Boolean, required: true },
    detail: { type: String, default: undefined },
  },
  embeddedOptions,
);

/** Outcome of the Aadhaar offline verification (OVSE). Nothing from the Aadhaar proof itself is kept. */
export const identityCheckSchema = new Schema(
  {
    method: { type: String, required: true, enum: ['AADHAAR_OVSE'] },
    provider: requiredString,
    passed: { type: Boolean, required: true },
    verifiedAt: timestamp(),
    resultHash: hexHash,
    checks: { type: [verificationCheckSchema], required: true },
  },
  embeddedOptions,
);

/** Result of verifying the student's eligibility presentation. */
const eligibilitySchema = new Schema(
  {
    verifiedAt: timestamp(),
    issuerDid: requiredString,
    credentialId: requiredString,
    subjectDid: requiredString,
    statusListUrl: requiredString,
    statusListIndex: { type: Number, required: true, min: 0 },
    /** Only the claims the policy asked for; anything else the holder disclosed is discarded. */
    disclosedClaims: { type: Schema.Types.Mixed, required: true },
    presentationHash: hexHash,
    checks: { type: [verificationCheckSchema], required: true },
    /** Absent on grants activated before Aadhaar verification was required. */
    identity: { type: identityCheckSchema, default: undefined },
  },
  embeddedOptions,
);

/** The student's acceptance of the consent notice (DPDP Act), and its withdrawal. */
const studentConsentSchema = new Schema(
  {
    termsVersion: requiredString,
    termsHash: hexHash,
    acceptedAt: timestamp(),
    withdrawnAt: timestamp(false),
  },
  embeddedOptions,
);

/** DRUNIX transactions that created and activated the grant. */
const grantLedgerSchema = new Schema(
  {
    createdTxId: requiredString,
    activatedTxId: String,
  },
  embeddedOptions,
);

/** A purpose-bound grant from an institution to one student. Its on-chain twin lives on DRUNIX. */
export const grantSchema = new Schema(
  {
    id: recordId,
    _rev: revision,
    institutionId: requiredString,
    studentId: requiredString,
    programName: requiredString,
    programRef: requiredString,
    /** Keyed pseudonym of the student; the only beneficiary identifier on DRUNIX. */
    beneficiaryRef: hexHash,
    amountPaise: paise(),
    utilisedPaise: paise(),
    /** Amount reserved by payments awaiting review. */
    heldPaise: paise(),
    validFrom: timestamp(),
    validUntil: timestamp(),
    status: { type: String, required: true, enum: GRANT_STATUSES },
    statusReason: String,
    consentVersion: { type: Number, required: true, min: 1 },
    policy: { type: consentPolicySchema, required: true },
    policyHash: hexHash,
    eligibility: eligibilitySchema,
    studentConsent: studentConsentSchema,
    createdAt: timestamp(),
    createdBy: requiredString,
    updatedAt: timestamp(),
    ledger: { type: grantLedgerSchema, required: true },
  },
  { ...modelOptions, collection: 'grants' },
);

grantSchema.index({ institutionId: 1, createdAt: -1 });
grantSchema.index({ studentId: 1, createdAt: -1 });
grantSchema.index({ status: 1, validUntil: 1 });
