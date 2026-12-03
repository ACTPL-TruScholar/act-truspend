import { type FormEvent, useEffect, useState } from 'react';
import { api } from '../../api';
import { RiskMeter } from '../../components/charts';
import { DecisionDetail, ReasonList } from '../../components/decision';
import { DecisionBadge, ErrorNote, Field, Modal } from '../../components/ui';
import { formatInr, rupeesToPaise } from '../../format';
import type { Grant, GrantCategory, Merchant, PaymentPreview, Transaction } from '../../types';

const PIPELINE = ['Checking grant rules', 'AI-powered risk assessment', 'Recording decision on DRUNIX', 'UPI payment and utilisation'];
/** Steps 0–1 run before the student confirms; steps 2–3 run after. */
const CONFIRM_AT = 2;
const OTHER = '__other__';

interface PaymentInput {
  merchantVpa: string;
  amountPaise: number;
  category: GrantCategory;
  note?: string;
}

/** Student pays a merchant from the grant. TruSpend decides; the UPI rail moves the money. */
export function PayForm({ grant, merchants, labels, onPaid }: { grant: Grant; merchants: Merchant[]; labels: Record<string, string>; onPaid: () => void }) {
  const permitted = grant.policy.permittedCategories;
  const [merchantVpa, setMerchantVpa] = useState(merchants.find((m) => m.verified && permitted.includes(m.category as GrantCategory))?.vpa ?? OTHER);
  const [customVpa, setCustomVpa] = useState('');
  const [amount, setAmount] = useState('2000');
  const [category, setCategory] = useState<GrantCategory>(permitted[0]!);
  const [note, setNote] = useState('');
  const [phase, setPhase] = useState<'idle' | 'checking' | 'paying'>('idle');
  const [stage, setStage] = useState(0);
  const [error, setError] = useState<Error | null>(null);
  const [result, setResult] = useState<Transaction | null>(null);
  const [pending, setPending] = useState<{ input: PaymentInput; preview: PaymentPreview } | null>(null);
  const busy = phase !== 'idle';

  useEffect(() => {
    const m = merchants.find((x) => x.vpa === merchantVpa);
    if (m && permitted.includes(m.category as GrantCategory)) setCategory(m.category as GrantCategory);
  }, [merchantVpa, merchants, permitted]);

  useEffect(() => {
    if (phase === 'idle') return;
    const [first, last] = phase === 'checking' ? [0, CONFIRM_AT - 1] : [CONFIRM_AT, PIPELINE.length - 1];
    setStage(first);
    const timer = setInterval(() => setStage((s) => Math.min(s + 1, last)), 450);
    return () => clearInterval(timer);
  }, [phase]);

  const verified = merchants.filter((m) => m.verified && permitted.includes(m.category as GrantCategory));
  const others = merchants.filter((m) => !verified.includes(m));
  const amountPaise = rupeesToPaise(amount);

  /** The payment itself: the server checks everything again, records the decision on DRUNIX and pays over UPI. */
  const pay = async (input: PaymentInput) => {
    setPending(null);
    setPhase('paying');
    try {
      const r = await api.post<{ transaction: Transaction }>(`/student/grants/${grant.id}/payments`, input);
      setResult(r.transaction);
      onPaid();
    } catch (err) {
      setError(err as Error);
    } finally {
      setPhase('idle');
    }
  };

  /** Pay: check the rules and the AI risk first, then ask the student to confirm. */
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const input: PaymentInput = {
      merchantVpa: merchantVpa === OTHER ? customVpa.trim() : merchantVpa,
      amountPaise,
      category,
      ...(note.trim() ? { note: note.trim() } : {}),
    };
    setPhase('checking');
    setError(null);
    setResult(null);
    try {
      const r = await api.post<{ preview: PaymentPreview }>(`/student/grants/${grant.id}/payments/preview`, input);
      // A refusal needs no confirmation; it is still recorded on DRUNIX, and no money moves.
      if (r.preview.outcome === 'REJECTED') return void (await pay(input));
      setPending({ input, preview: r.preview });
      setPhase('idle');
    } catch (err) {
      setError(err as Error);
      setPhase('idle');
    }
  };

  return (
    <div>
      <form className="stack" onSubmit={submit}>
        <div className="form-grid">
          <Field label="Pay to">
            <select className="input" value={merchantVpa} onChange={(e) => setMerchantVpa(e.target.value)}>
              <optgroup label="Verified education merchants">
                {verified.map((m) => (
                  <option key={m.id} value={m.vpa}>
                    {m.name} · {m.vpa}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Other registered merchants">
                {others.map((m) => (
                  <option key={m.id} value={m.vpa}>
                    {m.name} · {m.vpa}
                    {m.verified ? '' : ' (unverified)'}
                  </option>
                ))}
              </optgroup>
              <option value={OTHER}>Someone else: enter a UPI ID</option>
            </select>
          </Field>
          {merchantVpa === OTHER ? (
            <Field label="UPI ID">
              <input className="input" placeholder="name@bank" value={customVpa} onChange={(e) => setCustomVpa(e.target.value)} required />
            </Field>
          ) : (
            <Field label="Purpose">
              <select className="input" value={category} onChange={(e) => setCategory(e.target.value as GrantCategory)}>
                {permitted.map((c) => (
                  <option key={c} value={c}>
                    {labels[c] ?? c}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <Field label="Amount" hint={`Available: ${formatInr(grant.availablePaise)}`}>
            <div className="input-prefix">
              <span>₹</span>
              <input className="input" type="number" min={1} max={10000000} step="1" value={amount} onChange={(e) => setAmount(e.target.value)} required />
            </div>
          </Field>
          {merchantVpa === OTHER ? (
            <Field label="Purpose">
              <select className="input" value={category} onChange={(e) => setCategory(e.target.value as GrantCategory)}>
                {permitted.map((c) => (
                  <option key={c} value={c}>
                    {labels[c] ?? c}
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            <Field label="Note (optional)">
              <input className="input" maxLength={140} placeholder="e.g. Machine learning course" value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
          )}
        </div>
        <ErrorNote error={error} />
        <div className="spread">
          <span className="small muted">Paid over UPI from {grant.institution.shortName}'s grant account. TruSpend never holds the money.</span>
          <button className="btn primary" type="submit" disabled={busy || !!pending || !(amountPaise > 0)}>
            {phase === 'checking' ? 'Checking…' : phase === 'paying' ? 'Paying…' : `Pay ${amountPaise > 0 ? formatInr(amountPaise) : ''}`}
          </button>
        </div>
      </form>

      {busy && (
        <div className="result-panel pipeline" aria-live="polite">
          {PIPELINE.map((p, i) => (
            <div key={p} className={`pipeline-step ${i === stage ? 'active' : i < stage ? 'done' : ''}`}>
              {i < stage ? <span aria-hidden>✓</span> : i === stage ? <span className="spinner" /> : <span aria-hidden>○</span>}
              {p}
            </div>
          ))}
        </div>
      )}
      {result && !busy && (
        <div className="result-panel" aria-live="polite">
          <DecisionDetail txn={result} rules={grant.policy} />
        </div>
      )}
      {pending && (
        <ConfirmPayment
          preview={pending.preview}
          label={labels[pending.input.category] ?? pending.input.category}
          rules={grant.policy}
          onCancel={() => setPending(null)}
          onConfirm={() => void pay(pending.input)}
        />
      )}
    </div>
  );
}

/** What the checks found, and the student's go-ahead before anything is recorded or paid. */
function ConfirmPayment({
  preview,
  label,
  rules,
  onCancel,
  onConfirm,
}: {
  preview: PaymentPreview;
  label: string;
  rules: Grant['policy'];
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { outcome, risk } = preview;
  const amount = formatInr(preview.amountPaise);
  const approved = outcome === 'APPROVED';
  const needsPerson = preview.reasons.filter((r) => r.effect === 'APPROVAL' || r.effect === 'FLAG');
  const payee = preview.merchant.name ? `${preview.merchant.name} (${preview.merchant.vpa})` : preview.merchant.vpa;
  const score = risk ? `${risk.risk_score}/100 (${risk.risk_level.toLowerCase()})` : null;

  return (
    <Modal
      title={approved ? 'Confirm payment' : outcome === 'FLAGGED' ? 'Send for review?' : 'Send for approval?'}
      onClose={onCancel}
      footer={
        <>
          <button className="btn" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn primary" onClick={onConfirm} autoFocus>
            {approved ? `Confirm and pay ${amount}` : outcome === 'FLAGGED' ? 'Send for review' : 'Send for approval'}
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="confirm-summary">
          <div>
            <div className="confirm-amount">{amount}</div>
            <div className="small muted">
              to {payee} · {label}
            </div>
          </div>
          <DecisionBadge outcome={outcome} large />
        </div>

        {approved ? (
          <div className="callout good">
            <strong>No risk found.</strong> {score ? `AI risk score ${score}. ` : ''}The payment meets your grant rules and will be paid over UPI as soon as you
            confirm.
          </div>
        ) : (
          <div className={`callout ${outcome === 'FLAGGED' ? 'critical' : 'warning'}`}>
            <strong>{outcome === 'FLAGGED' ? 'High risk: this payment needs a review.' : 'This payment needs approval.'}</strong>{' '}
            {score ? `AI risk score ${score}. ` : ''}If you continue, {amount} is held from your balance and sent to your grants office. It is paid only
            if they approve it.
            {needsPerson.length > 0 && (
              <ul className="confirm-why">
                {needsPerson.map((r, i) => (
                  <li key={`${r.code}-${i}`}>{r.message}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {risk && <RiskMeter score={risk.risk_score} level={risk.risk_level} approvalAt={rules.riskApprovalThreshold} flagAt={rules.riskFlagThreshold} />}
        {!risk && preview.riskUnavailableReason && (
          <div className="callout warning">AI-Powered Risk Intelligence is unavailable ({preview.riskUnavailableReason}), so a person must approve this payment.</div>
        )}

        <details>
          <summary className="small">See every check</summary>
          <div style={{ marginTop: 8 }}>
            <ReasonList reasons={preview.reasons} />
          </div>
        </details>
        <p className="small muted">Nothing has been recorded or paid yet. The checks run again when you confirm, and the decision is then recorded on DRUNIX.</p>
      </div>
    </Modal>
  );
}
