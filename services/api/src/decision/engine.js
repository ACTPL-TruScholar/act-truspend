/**
 * Combines programmable-consent results with AI-Powered Risk Intelligence's assessment.
 * Precedence: REJECTED > FLAGGED > APPROVAL_REQUIRED > APPROVED.
 * Consent rules are final; AI-Powered Risk Intelligence can only escalate a payment, never approve one that the
 * rules reject, and a missing assessment routes the payment to a person rather than approving it.
 */
export function decide(consentReasons, risk, policy) {
  const reasons = [...consentReasons];
  const firstWith = (effect) => reasons.find((r) => r.effect === effect);

  const rejection = firstWith('REJECT');
  if (rejection) return { outcome: 'REJECTED', reasons, summary: rejection.message };

  if (risk === null || 'unavailable' in risk) {
    reasons.push({
      code: 'RISK_ASSESSMENT_UNAVAILABLE',
      source: 'SYSTEM',
      effect: 'APPROVAL',
      message: 'The AI risk assessment was unavailable, so this payment needs institutional approval.',
    });
  } else {
    const a = risk.assessment;
    for (const signal of a.signals) {
      reasons.push({ code: signal.code, source: 'GUARDIAN_AI', effect: 'INFO', message: signal.message });
    }
    if (a.anomaly.is_anomalous) {
      reasons.push({
        code: 'ANOMALY_DETECTED',
        source: 'GUARDIAN_AI',
        effect: 'INFO',
        message: `Unusual pattern compared with typical grant payments (anomaly model added ${a.anomaly.points} points).`,
      });
    }
    if (a.risk_score >= policy.riskFlagThreshold) {
      reasons.push({
        code: 'RISK_FLAGGED',
        source: 'GUARDIAN_AI',
        effect: 'FLAG',
        message: `AI risk score ${a.risk_score}/100 is at or above the flag threshold of ${policy.riskFlagThreshold}. ${a.summary}`,
      });
    } else if (a.risk_score >= policy.riskApprovalThreshold) {
      reasons.push({
        code: 'RISK_ELEVATED',
        source: 'GUARDIAN_AI',
        effect: 'APPROVAL',
        message: `AI risk score ${a.risk_score}/100 is at or above the approval threshold of ${policy.riskApprovalThreshold}, so institutional approval is required. ${a.summary}`,
      });
    } else {
      reasons.push({
        code: 'RISK_ACCEPTABLE',
        source: 'GUARDIAN_AI',
        effect: 'PASS',
        message: `AI risk score ${a.risk_score}/100 (${a.risk_level.toLowerCase()}). ${a.summary}`,
      });
    }
  }

  const flag = firstWith('FLAG');
  if (flag) return { outcome: 'FLAGGED', reasons, summary: `Flagged for review: ${flag.message}` };
  const approval = firstWith('APPROVAL');
  if (approval)
    return { outcome: 'APPROVAL_REQUIRED', reasons, summary: `Additional institutional approval is required. ${approval.message}` };
  return { outcome: 'APPROVED', reasons, summary: 'Transaction matches an approved education category and satisfies the grant rules.' };
}

/** Reason codes for the ledger: unique, at most 20, most significant first. */
export function ledgerReasonCodes(reasons) {
  const weight = { REJECT: 0, FLAG: 1, APPROVAL: 2, INFO: 3, PASS: 4 };
  const ordered = [...reasons].sort((a, b) => weight[a.effect] - weight[b.effect]);
  return [...new Set(ordered.map((r) => r.code))].filter((c) => /^[A-Z_]{2,60}$/.test(c)).slice(0, 20);
}
