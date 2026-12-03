import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, useResource } from '../../api';
import { RiskMeter } from '../../components/charts';
import { ReasonList } from '../../components/decision';
import { Badge, Card, DecisionBadge, Empty, ErrorNote, Field, Spinner } from '../../components/ui';
import { formatDateTime, formatInr } from '../../format';
import type { Grant, Transaction } from '../../types';
import { useInstitution } from './InstitutionApp';

type Review = Transaction & { grant: Grant };

export function Approvals() {
  const { refreshPending } = useInstitution();
  const { data, error, loading, reload } = useResource<{ reviews: Review[] }>('/institution/reviews');
  const done = () => {
    void reload();
    refreshPending();
  };
  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Approvals</h1>
          <p>Payments flagged by AI-Powered Risk Intelligence or held by the grant rules. The amount is on hold until you decide.</p>
        </div>
      </div>
      <ErrorNote error={error} />
      {!data ? (
        !error && <div className="empty"><Spinner /></div>
      ) : data.reviews.length === 0 ? (
        <Card>
          <Empty>Nothing is waiting for approval.</Empty>
        </Card>
      ) : (
        <div className={`stack ${loading ? 'reloading' : ''}`}>
          {data.reviews.map((r) => (
            <ReviewCard key={r.id} review={r} onDone={done} />
          ))}
        </div>
      )}
    </div>
  );
}

function ReviewCard({ review, onDone }: { review: Review; onDone: () => void }) {
  const { meta } = useInstitution();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<'APPROVED' | 'REJECTED' | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const risk = review.decision.risk;

  const act = async (outcome: 'APPROVED' | 'REJECTED') => {
    setBusy(outcome);
    setError(null);
    try {
      await api.post(`/institution/transactions/${review.id}/review`, { outcome, note: note.trim() });
      onDone();
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card
      title={
        <>
          {formatInr(review.amountPaise)} to {review.merchant.name}
        </>
      }
      subtitle={
        <>
          {review.student?.name} · {meta.categoryLabels[review.category]} · {formatDateTime(review.createdAt)} · <span className="mono">{review.id}</span>
        </>
      }
      actions={<DecisionBadge outcome={review.decision.outcome} large />}
    >
      <div className="grid-main">
        <div className="stack">
          <p>{review.decision.summary}</p>
          {risk && <RiskMeter score={risk.risk_score} level={risk.risk_level} approvalAt={review.grant.policy.riskApprovalThreshold} flagAt={review.grant.policy.riskFlagThreshold} />}
          <ReasonList reasons={review.decision.reasons} />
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
          {review.note && <div className="callout small">Student's note: “{review.note}”</div>}
        </div>
        <div className="stack">
          <div className="callout">
            <div className="section-title">Merchant</div>
            <div className="row" style={{ gap: 8 }}>
              <strong>{review.merchant.name}</strong>
              {review.merchant.verified ? (
                <Badge tone="good" icon="✓">Verified</Badge>
              ) : review.merchant.id ? (
                <Badge tone="warning" icon="!">Unverified</Badge>
              ) : (
                <Badge tone="critical" icon="?">Not registered</Badge>
              )}
            </div>
            <div className="small subtle">
              {review.merchant.vpa}
              {review.merchant.mcc && <> · MCC {review.merchant.mcc}</>}
              {review.merchant.registeredDays !== null && <> · on TruSpend {review.merchant.registeredDays} days</>}
            </div>
          </div>
          <div className="callout">
            <div className="section-title">Grant</div>
            <Link to={`/institution/grants/${review.grantId}`}>{review.grant.programName}</Link>
            <div className="small subtle">
              {formatInr(review.grant.availablePaise + review.amountPaise)} available including this hold · consent v{review.decision.consentVersion}
            </div>
          </div>
          <Field label="Decision note" hint="Kept off-chain; DRUNIX stores only its hash.">
            <textarea className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. Confirmed course enrolment with the provider" />
          </Field>
          <ErrorNote error={error} />
          <div className="row">
            <button className="btn good" disabled={!!busy || note.trim().length < 3} onClick={() => act('APPROVED')}>
              {busy === 'APPROVED' ? 'Approving…' : '✓ Approve and pay'}
            </button>
            <button className="btn danger" disabled={!!busy || note.trim().length < 3} onClick={() => act('REJECTED')}>
              {busy === 'REJECTED' ? 'Rejecting…' : '✕ Reject'}
            </button>
          </div>
        </div>
      </div>
    </Card>
  );
}
