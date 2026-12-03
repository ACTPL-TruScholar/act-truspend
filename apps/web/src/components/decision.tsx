import type { DecisionReason, SpendingRules, Transaction } from '../types';
import { formatDateTime, formatInr } from '../format';
import { RiskMeter } from './charts';
import { DecisionBadge, Hash, TxnStatusBadge } from './ui';

const EFFECT_ICON: Record<DecisionReason['effect'], string> = { PASS: '✓', REJECT: '✕', APPROVAL: '!', FLAG: '⚑', INFO: 'i' };
const EFFECT_LABEL: Record<DecisionReason['effect'], string> = { PASS: 'Passed', REJECT: 'Blocks payment', APPROVAL: 'Needs approval', FLAG: 'Flagged', INFO: 'Signal' };
const SOURCE_TITLE: Record<DecisionReason['source'], string> = {
  CONSENT: 'Grant rules (programmable consent)',
  GUARDIAN_AI: 'AI-Powered Risk Intelligence signals',
  ELIGIBILITY: 'Eligibility',
  SYSTEM: 'System',
};

export function ReasonList({ reasons }: { reasons: DecisionReason[] }) {
  const groups = (['CONSENT', 'GUARDIAN_AI', 'SYSTEM', 'ELIGIBILITY'] as const)
    .map((source) => ({ source, items: reasons.filter((r) => r.source === source) }))
    .filter((g) => g.items.length > 0);
  return (
    <div>
      {groups.map((g) => (
        <div className="reason-group" key={g.source}>
          <div className="section-title">{SOURCE_TITLE[g.source]}</div>
          <ul className="reasons">
            {g.items.map((r, i) => (
              <li key={`${r.code}-${i}`}>
                <span className={`reason-icon ${r.effect}`} aria-label={EFFECT_LABEL[r.effect]} title={EFFECT_LABEL[r.effect]}>
                  {EFFECT_ICON[r.effect]}
                </span>
                <span>
                  {r.message}
                  <span className="reason-code">{r.code}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Full, explainable view of one payment decision. */
export function DecisionDetail({ txn, rules }: { txn: Transaction; rules?: Pick<SpendingRules, 'riskApprovalThreshold' | 'riskFlagThreshold'> }) {
  const risk = txn.decision.risk;
  return (
    <div className="stack">
      <div className="row">
        <DecisionBadge outcome={txn.decision.outcome} large />
        <TxnStatusBadge status={txn.status} />
      </div>
      <p>{txn.decision.summary}</p>

      {txn.payment?.status === 'SUCCESS' && (
        <div className="callout good">
          Paid <strong>{formatInr(txn.amountPaise)}</strong> to {txn.merchant.name} over UPI. RRN <code>{txn.payment.rrn}</code> · UPI ref{' '}
          <code>{txn.payment.upiTxnId}</code>
          <div className="small subtle" style={{ marginTop: 4 }}>
            Debited from the institution's grant account <code>{txn.payment.payerVpa}</code>. TruSpend authorised the payment but never held the funds.
          </div>
        </div>
      )}
      {txn.payment?.status === 'FAILED' && (
        <div className="callout critical">
          The UPI payment failed: {txn.payment.failureReason}. Your grant balance was not used.
        </div>
      )}
      {txn.review && (
        <div className="callout">
          <strong>{txn.review.outcome === 'APPROVED' ? 'Approved' : 'Rejected'}</strong> by {txn.review.reviewedBy} on {formatDateTime(txn.review.reviewedAt)}: “{txn.review.note}”
        </div>
      )}

      {risk && rules && <RiskMeter score={risk.risk_score} level={risk.risk_level} approvalAt={rules.riskApprovalThreshold} flagAt={rules.riskFlagThreshold} />}
      {!risk && txn.decision.riskUnavailableReason && <div className="callout warning">AI-Powered Risk Intelligence was unavailable ({txn.decision.riskUnavailableReason}), so this payment was routed to a person.</div>}

      <ReasonList reasons={txn.decision.reasons} />

      {risk && risk.anomaly.contributors.length > 0 && (
        <div>
          <div className="section-title">What looked unusual</div>
          <ul className="reasons">
            {risk.anomaly.contributors.map((c) => (
              <li key={c.feature}>
                <span className="reason-icon INFO">i</span>
                <span>{c.message}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="small subtle row" style={{ gap: 8 }}>
        <span>Decision recorded on DRUNIX</span>
        <Hash value={txn.decision.ledgerTxId} label="Ledger transaction" />
        <span>· record hash</span>
        <Hash value={txn.decision.decisionHash} label="Decision hash" />
        {risk && <span className="muted">· {risk.model_version}</span>}
      </div>
    </div>
  );
}
