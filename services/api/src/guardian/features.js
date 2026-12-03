import { availablePaise } from '../consent/engine.js';
import { DAY_MS } from '../lib/format.js';

/**
 * Builds the AI-Powered Risk Intelligence request from this grant's own transactions. Nothing outside the grant
 * (and nothing identifying the student) is sent, so no wider behavioural profile is built.
 */
export function buildAssessmentRequest(input) {
  const { grant, history, now, merchant } = input;
  const t = now.getTime();
  const within = (ms) => history.filter((h) => t - Date.parse(h.createdAt) <= ms);
  const last24h = within(DAY_MS);
  const last7d = within(7 * DAY_MS);
  const latest = history.reduce((max, h) => Math.max(max ?? 0, Date.parse(h.createdAt)), null);
  const activatedAt = grant.eligibility?.verifiedAt ?? grant.createdAt;

  return {
    txn_ref: input.txnRef,
    amount_paise: input.amountPaise,
    declared_category: input.category,
    timestamp: now.toISOString(),
    merchant: {
      merchant_id: merchant.id,
      verified: merchant.verified,
      mcc: merchant.mcc,
      category: merchant.category,
      registered_days: merchant.registeredDays,
    },
    grant: {
      total_paise: grant.amountPaise,
      available_paise: Math.max(0, availablePaise(grant)),
      days_since_activation: Math.max(0, Math.floor((t - Date.parse(activatedAt)) / DAY_MS)),
      days_to_expiry: Math.max(0, Math.floor((Date.parse(grant.validUntil) - t) / DAY_MS)),
      permitted_categories: grant.policy.permittedCategories,
    },
    history: {
      txn_count_24h: last24h.length,
      amount_24h_paise: last24h.filter((h) => h.status !== 'REJECTED').reduce((s, h) => s + h.amountPaise, 0),
      txn_count_7d: last7d.length,
      distinct_merchants_7d: new Set(last7d.map((h) => h.merchant.vpa)).size,
      prior_txns_with_merchant: history.filter((h) => h.merchant.vpa === merchant.vpa && h.status === 'COMPLETED').length,
      minutes_since_last_txn: latest === null ? null : Math.max(0, Math.floor((t - latest) / 60_000)),
      rejected_or_flagged_7d: last7d.filter((h) => h.decision.record.outcome === 'REJECTED' || h.decision.record.outcome === 'FLAGGED')
        .length,
    },
  };
}
