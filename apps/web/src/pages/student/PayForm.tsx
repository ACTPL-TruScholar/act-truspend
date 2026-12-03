import { type FormEvent, useEffect, useState } from 'react';
import { api } from '../../api';
import { DecisionDetail } from '../../components/decision';
import { ErrorNote, Field } from '../../components/ui';
import { formatInr, rupeesToPaise } from '../../format';
import type { Grant, GrantCategory, Merchant, Transaction } from '../../types';

const PIPELINE = ['Checking grant rules', 'AI-powered risk assessment', 'Recording decision on DRUNIX', 'UPI payment and utilisation'];
const OTHER = '__other__';

/** Student pays a merchant from the grant. TruSpend decides; the UPI rail moves the money. */
export function PayForm({ grant, merchants, labels, onPaid }: { grant: Grant; merchants: Merchant[]; labels: Record<string, string>; onPaid: () => void }) {
  const permitted = grant.policy.permittedCategories;
  const [merchantVpa, setMerchantVpa] = useState(merchants.find((m) => m.verified && permitted.includes(m.category as GrantCategory))?.vpa ?? OTHER);
  const [customVpa, setCustomVpa] = useState('');
  const [amount, setAmount] = useState('2000');
  const [category, setCategory] = useState<GrantCategory>(permitted[0]!);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(0);
  const [error, setError] = useState<Error | null>(null);
  const [result, setResult] = useState<Transaction | null>(null);

  useEffect(() => {
    const m = merchants.find((x) => x.vpa === merchantVpa);
    if (m && permitted.includes(m.category as GrantCategory)) setCategory(m.category as GrantCategory);
  }, [merchantVpa, merchants, permitted]);

  useEffect(() => {
    if (!busy) return;
    setStage(0);
    const timer = setInterval(() => setStage((s) => Math.min(s + 1, PIPELINE.length - 1)), 450);
    return () => clearInterval(timer);
  }, [busy]);

  const verified = merchants.filter((m) => m.verified && permitted.includes(m.category as GrantCategory));
  const others = merchants.filter((m) => !verified.includes(m));
  const amountPaise = rupeesToPaise(amount);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const r = await api.post<{ transaction: Transaction }>(`/student/grants/${grant.id}/payments`, {
        merchantVpa: merchantVpa === OTHER ? customVpa.trim() : merchantVpa,
        amountPaise,
        category,
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      setResult(r.transaction);
      onPaid();
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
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
          <button className="btn primary" type="submit" disabled={busy || !(amountPaise > 0)}>
            {busy ? 'Checking…' : `Pay ${amountPaise > 0 ? formatInr(amountPaise) : ''}`}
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
    </div>
  );
}
