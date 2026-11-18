import { CATEGORY_LABELS, isGrantCategory } from '../domain/categories.js';
import { formatDateIst, formatInr, istDateKey } from '../lib/format.js';

/** Transactions that count against limits: completed, in flight, or holding funds for review. */
const COUNTS_AGAINST_LIMITS = new Set(['COMPLETED', 'PROCESSING', 'PENDING_REVIEW']);

export const availablePaise = (grant) => grant.amountPaise - grant.utilisedPaise - grant.heldPaise;

/**
 * Programmable consent: deterministic evaluation of the grant's rules. Returns every reason
 * (passes included) so the decision is fully explainable.
 */
export function evaluateConsent(input) {
  const { grant, policy, now, amountPaise, category, merchant } = input;
  const reasons = [];
  const reject = (code, message) => reasons.push({ code, source: 'CONSENT', effect: 'REJECT', message });
  const approval = (code, message) => reasons.push({ code, source: 'CONSENT', effect: 'APPROVAL', message });
  const pass = (code, message) => reasons.push({ code, source: 'CONSENT', effect: 'PASS', message });
  const label = CATEGORY_LABELS[category];

  // Grant state and validity
  if (grant.status !== 'ACTIVE') {
    const messages = {
      PENDING_ELIGIBILITY: 'Eligibility has not been verified for this grant yet.',
      SUSPENDED: 'This grant has been suspended by the institution.',
      CLOSED: 'This grant is closed.',
      EXPIRED: `This grant expired on ${formatDateIst(grant.validUntil)}.`,
    };
    reject('GRANT_NOT_ACTIVE', messages[grant.status] ?? 'This grant is not active.');
  }
  if (now.getTime() < Date.parse(grant.validFrom))
    reject('GRANT_NOT_YET_VALID', `This grant becomes valid on ${formatDateIst(grant.validFrom)}.`);
  if (now.getTime() >= Date.parse(grant.validUntil) && grant.status !== 'EXPIRED') {
    reject('GRANT_EXPIRED', `This grant expired on ${formatDateIst(grant.validUntil)}.`);
  }

  // Eligibility credential still valid
  if (input.credentialStatus === 'REVOKED') {
    reject('CREDENTIAL_REVOKED', "The student's eligibility credential has been revoked by the issuer.");
  } else if (input.credentialStatus === 'UNKNOWN') {
    approval('CREDENTIAL_STATUS_UNKNOWN', 'Eligibility credential status could not be confirmed, so institutional approval is required.');
  } else {
    pass('ELIGIBILITY_VALID', 'Eligibility credential is valid and has not been revoked.');
  }

  // Purpose
  if (!policy.permittedCategories.includes(category)) {
    reject('CATEGORY_NOT_PERMITTED', `${label} is not a permitted purpose for this grant.`);
  } else {
    pass('CATEGORY_PERMITTED', `Transaction matches an approved education category (${label}).`);
  }
  if (merchant.category && (!isGrantCategory(merchant.category) || !policy.permittedCategories.includes(merchant.category))) {
    reject(
      'MERCHANT_PURPOSE_MISMATCH',
      `Merchant does not match the permitted grant purpose (registered as ${CATEGORY_LABELS[merchant.category]}).`,
    );
  }

  // Merchant
  if (merchant.id && policy.blockedMerchantIds.includes(merchant.id)) {
    reject('MERCHANT_BLOCKED', 'This merchant has been blocked for this grant by the institution.');
  }
  if (merchant.verified) {
    pass('MERCHANT_VERIFIED', 'Merchant is a verified education provider.');
  } else if (policy.merchantRule === 'VERIFIED_ONLY') {
    reject('MERCHANT_NOT_VERIFIED', 'Only verified education merchants can be paid from this grant.');
  } else if (!merchant.id) {
    approval('MERCHANT_UNREGISTERED', 'Merchant is not registered with TruSpend, so institutional approval is required.');
  } else {
    approval('MERCHANT_UNVERIFIED', 'Merchant is not yet verified as an education provider, so institutional approval is required.');
  }

  // Amount limits
  let withinLimits = true;
  if (amountPaise > policy.maxTransactionPaise) {
    withinLimits = false;
    reject(
      'EXCEEDS_TRANSACTION_LIMIT',
      `${formatInr(amountPaise)} exceeds the per-transaction limit of ${formatInr(policy.maxTransactionPaise)}.`,
    );
  }
  const available = availablePaise(grant);
  if (amountPaise > available) {
    withinLimits = false;
    reject('INSUFFICIENT_BALANCE', `${formatInr(amountPaise)} exceeds the available grant balance of ${formatInr(available)}.`);
  }
  const categoryLimit = policy.categoryLimitsPaise[category];
  if (categoryLimit !== undefined) {
    const spent = input.history
      .filter((t) => t.category === category && COUNTS_AGAINST_LIMITS.has(t.status))
      .reduce((sum, t) => sum + t.amountPaise, 0);
    if (spent + amountPaise > categoryLimit) {
      withinLimits = false;
      reject(
        'CATEGORY_LIMIT_EXCEEDED',
        `Transaction exceeds the configured category limit: ${label} spending would reach ${formatInr(spent + amountPaise)} against a limit of ${formatInr(categoryLimit)}.`,
      );
    }
  }
  const today = istDateKey(now);
  const todayCount = input.history.filter((t) => t.status !== 'REJECTED' && istDateKey(new Date(t.createdAt)) === today).length;
  if (todayCount >= policy.maxTransactionsPerDay) {
    withinLimits = false;
    reject('DAILY_LIMIT_REACHED', `The daily limit of ${policy.maxTransactionsPerDay} payment(s) for this grant has been reached.`);
  }
  if (withinLimits) pass('WITHIN_LIMITS', 'Within the per-transaction limit, category limit and available balance.');

  // Approval requirements
  if (policy.approvalThresholdPaise !== null && amountPaise > policy.approvalThresholdPaise) {
    approval('ABOVE_APPROVAL_THRESHOLD', `Payments above ${formatInr(policy.approvalThresholdPaise)} need institutional approval.`);
  }
  if (policy.approvalRequiredCategories.includes(category)) {
    approval('CATEGORY_REQUIRES_APPROVAL', `${label} payments need institutional approval.`);
  }

  return reasons;
}
