import { z } from 'zod';
import { GRANT_CATEGORIES } from '../domain/categories.js';
import { hashRecord } from '../lib/canonical.js';
import { ELIGIBILITY_CREDENTIAL_TYPE } from '../vc/issuer.js';

// ₹1 to ₹1 crore, in paise.
const paise = z.number().int().min(100).max(1_000_000_000);
const category = z.enum(GRANT_CATEGORIES);

/** Spending rules an institution can configure. Eligibility requirements are set by the server. */
export const spendingRulesSchema = z
  .strictObject({
    permittedCategories: z.array(category).min(1),
    maxTransactionPaise: paise,
    approvalThresholdPaise: paise.nullable(),
    categoryLimitsPaise: z.partialRecord(category, paise),
    approvalRequiredCategories: z.array(category),
    merchantRule: z.enum(['VERIFIED_ONLY', 'REVIEW_UNVERIFIED']),
    blockedMerchantIds: z.array(z.string().regex(/^[A-Za-z0-9_-]{3,64}$/)).max(100),
    maxTransactionsPerDay: z.number().int().min(1).max(50),
    riskApprovalThreshold: z.number().int().min(1).max(100),
    riskFlagThreshold: z.number().int().min(1).max(100),
  })
  .superRefine((rules, ctx) => {
    const permitted = new Set(rules.permittedCategories);
    if (permitted.size !== rules.permittedCategories.length) {
      ctx.addIssue({ code: 'custom', path: ['permittedCategories'], message: 'Categories must not repeat' });
    }
    for (const c of rules.approvalRequiredCategories) {
      if (!permitted.has(c))
        ctx.addIssue({ code: 'custom', path: ['approvalRequiredCategories'], message: `${c} is not a permitted category` });
    }
    for (const c of Object.keys(rules.categoryLimitsPaise)) {
      if (!permitted.has(c)) {
        ctx.addIssue({ code: 'custom', path: ['categoryLimitsPaise', c], message: `${c} is not a permitted category` });
      }
    }
    if (rules.riskApprovalThreshold >= rules.riskFlagThreshold) {
      ctx.addIssue({
        code: 'custom',
        path: ['riskApprovalThreshold'],
        message: 'Risk approval threshold must be below the flag threshold',
      });
    }
    if (rules.approvalThresholdPaise !== null && rules.approvalThresholdPaise >= rules.maxTransactionPaise) {
      ctx.addIssue({
        code: 'custom',
        path: ['approvalThresholdPaise'],
        message: 'Approval threshold must be below the per-transaction limit',
      });
    }
  });

/** Defaults for the ₹10,000 Learning Grant described in the proposal. */
export function defaultSpendingRules() {
  return {
    permittedCategories: [...GRANT_CATEGORIES],
    maxTransactionPaise: 5_000_00,
    approvalThresholdPaise: 3_000_00,
    categoryLimitsPaise: { BOOKS: 3_000_00 },
    approvalRequiredCategories: ['LEARNING_RESOURCES'],
    merchantRule: 'REVIEW_UNVERIFIED',
    blockedMerchantIds: [],
    maxTransactionsPerDay: 5,
    // Matches AI-Powered Risk Intelligence's bands: MEDIUM (30–59) goes to a person, HIGH (60+) is flagged.
    riskApprovalThreshold: 30,
    riskFlagThreshold: 60,
  };
}

export function buildPolicy(rules, institution) {
  return {
    ...rules,
    eligibility: {
      credentialType: ELIGIBILITY_CREDENTIAL_TYPE,
      trustedIssuerDids: [institution.issuerDid],
      requiredClaims: { enrolmentStatus: 'ACTIVE', learningGrantEligible: true },
      optionalClaims: ['programme'],
    },
  };
}

/** Anchored on DRUNIX as `consentPolicyHash`. */
export const policyHash = (policy) => hashRecord(policy);
