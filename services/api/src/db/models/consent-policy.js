import { Schema } from 'mongoose';
import { GRANT_CATEGORIES } from '../../domain/categories.js';
import { embeddedOptions, paise } from './common.js';

const grantCategory = { type: String, enum: GRANT_CATEGORIES };

/** What the student must prove, and may optionally share, to activate the grant. */
const eligibilityRequirementsSchema = new Schema(
  {
    credentialType: { type: String, required: true, enum: ['StudentEligibilityCredential'] },
    trustedIssuerDids: { type: [String], required: true },
    requiredClaims: new Schema(
      {
        enrolmentStatus: { type: String, required: true, enum: ['ACTIVE'] },
        learningGrantEligible: { type: Boolean, required: true },
      },
      embeddedOptions,
    ),
    /** Claims the student may optionally share. Anything else is never requested. */
    optionalClaims: { type: [String], required: true },
  },
  embeddedOptions,
);

/**
 * A grant's programmable consent: spending rules set by the institution plus eligibility
 * requirements set by TruSpend. Its canonical SHA-256 is anchored on DRUNIX as consentPolicyHash.
 */
export const consentPolicySchema = new Schema(
  {
    permittedCategories: { type: [grantCategory], required: true },
    maxTransactionPaise: paise(),
    /** Payments above this amount need institutional approval. Null disables the threshold. */
    approvalThresholdPaise: { ...paise(false), default: undefined },
    /** Lifetime cap per category, in paise. */
    categoryLimitsPaise: { type: Map, of: paise(), required: true },
    approvalRequiredCategories: { type: [grantCategory], required: true },
    /** VERIFIED_ONLY rejects unverified merchants; REVIEW_UNVERIFIED routes them for approval. */
    merchantRule: { type: String, required: true, enum: ['VERIFIED_ONLY', 'REVIEW_UNVERIFIED'] },
    blockedMerchantIds: { type: [String], required: true },
    maxTransactionsPerDay: { type: Number, required: true, min: 1 },
    /** GuardianAI risk score at or above which a payment needs institutional approval. */
    riskApprovalThreshold: { type: Number, required: true, min: 0, max: 100 },
    /** GuardianAI risk score at or above which a payment is flagged as suspicious. */
    riskFlagThreshold: { type: Number, required: true, min: 0, max: 100 },
    eligibility: { type: eligibilityRequirementsSchema, required: true },
  },
  embeddedOptions,
);
