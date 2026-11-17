import { formatInr, paiseToRupees, rupeesToPaise } from '../format';
import type { GrantCategory, Meta, SpendingRules } from '../types';
import { Field } from './ui';

/** Form for the programmable consent rules an institution attaches to a grant. */
export function RulesEditor({ rules, onChange, meta }: { rules: SpendingRules; onChange: (r: SpendingRules) => void; meta: Meta }) {
  const set = <K extends keyof SpendingRules>(key: K, value: SpendingRules[K]) => onChange({ ...rules, [key]: value });
  const toggle = (list: GrantCategory[], c: GrantCategory) => (list.includes(c) ? list.filter((x) => x !== c) : [...list, c]);

  const setPermitted = (c: GrantCategory) => {
    const permitted = toggle(rules.permittedCategories, c);
    const limits = { ...rules.categoryLimitsPaise };
    for (const k of Object.keys(limits) as GrantCategory[]) if (!permitted.includes(k)) delete limits[k];
    onChange({
      ...rules,
      permittedCategories: permitted,
      approvalRequiredCategories: rules.approvalRequiredCategories.filter((x) => permitted.includes(x)),
      categoryLimitsPaise: limits,
    });
  };

  return (
    <div className="stack">
      <Field label="Permitted purposes" hint="Payments for anything else are rejected.">
        <div className="chips">
          {meta.categories.map((c) => (
            <label className="chip" key={c.code}>
              <input type="checkbox" checked={rules.permittedCategories.includes(c.code)} onChange={() => setPermitted(c.code)} />
              {c.label}
            </label>
          ))}
        </div>
      </Field>

      <div className="form-grid">
        <Field label="Maximum per payment" hint="Larger payments are rejected.">
          <div className="input-prefix">
            <span>₹</span>
            <input
              className="input"
              type="number"
              min={1}
              step="1"
              value={paiseToRupees(rules.maxTransactionPaise)}
              onChange={(e) => set('maxTransactionPaise', rupeesToPaise(e.target.value) || 0)}
            />
          </div>
        </Field>
        <Field label="Needs approval above" hint="Leave empty for no amount threshold.">
          <div className="input-prefix">
            <span>₹</span>
            <input
              className="input"
              type="number"
              min={1}
              step="1"
              value={rules.approvalThresholdPaise === null ? '' : paiseToRupees(rules.approvalThresholdPaise)}
              onChange={(e) => set('approvalThresholdPaise', e.target.value === '' ? null : rupeesToPaise(e.target.value) || 0)}
            />
          </div>
        </Field>
      </div>

      <Field label="Purposes that always need approval">
        <div className="chips">
          {meta.categories
            .filter((c) => rules.permittedCategories.includes(c.code))
            .map((c) => (
              <label className="chip" key={c.code}>
                <input type="checkbox" checked={rules.approvalRequiredCategories.includes(c.code)} onChange={() => set('approvalRequiredCategories', toggle(rules.approvalRequiredCategories, c.code))} />
                {c.label}
              </label>
            ))}
        </div>
      </Field>

      <Field label="Lifetime limit per purpose" hint="Optional cap on total spend in a purpose over the grant's life.">
        <div className="form-grid">
          {meta.categories
            .filter((c) => rules.permittedCategories.includes(c.code))
            .map((c) => {
              const limit = rules.categoryLimitsPaise[c.code];
              return (
                <div className="input-prefix" key={c.code}>
                  <span style={{ minWidth: 150 }}>{c.label}</span>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    placeholder="No limit"
                    aria-label={`${c.label} limit in rupees`}
                    value={limit === undefined ? '' : paiseToRupees(limit)}
                    onChange={(e) => {
                      const next = { ...rules.categoryLimitsPaise };
                      if (e.target.value === '') delete next[c.code];
                      else next[c.code] = rupeesToPaise(e.target.value) || 0;
                      set('categoryLimitsPaise', next);
                    }}
                  />
                </div>
              );
            })}
        </div>
      </Field>

      <div className="form-grid">
        <Field label="Merchants">
          <select className="input" value={rules.merchantRule} onChange={(e) => set('merchantRule', e.target.value as SpendingRules['merchantRule'])}>
            <option value="REVIEW_UNVERIFIED">Verified pay instantly; others need approval</option>
            <option value="VERIFIED_ONLY">Verified education merchants only</option>
          </select>
        </Field>
        <Field label="Payments per day">
          <input className="input" type="number" min={1} max={50} value={rules.maxTransactionsPerDay} onChange={(e) => set('maxTransactionsPerDay', Number(e.target.value) || 1)} />
        </Field>
        <Field label="GuardianAI: approval at risk score" hint="Medium risk goes to a person.">
          <input className="input" type="number" min={1} max={99} value={rules.riskApprovalThreshold} onChange={(e) => set('riskApprovalThreshold', Number(e.target.value) || 1)} />
        </Field>
        <Field label="GuardianAI: flag at risk score" hint="High risk is flagged as suspicious.">
          <input className="input" type="number" min={2} max={100} value={rules.riskFlagThreshold} onChange={(e) => set('riskFlagThreshold', Number(e.target.value) || 1)} />
        </Field>
      </div>
    </div>
  );
}

/** Read-only summary of the rules, for students and grant detail pages. */
export function RulesSummary({ rules, labels }: { rules: SpendingRules; labels: Record<string, string> }) {
  const limits = Object.entries(rules.categoryLimitsPaise);
  return (
    <dl className="kv">
      <dt>Permitted purposes</dt>
      <dd>{rules.permittedCategories.map((c) => labels[c] ?? c).join(', ')}</dd>
      <dt>Per payment</dt>
      <dd>Up to {formatInr(rules.maxTransactionPaise)}</dd>
      <dt>Approval needed</dt>
      <dd>
        {[
          rules.approvalThresholdPaise !== null ? `above ${formatInr(rules.approvalThresholdPaise)}` : null,
          rules.approvalRequiredCategories.length ? `for ${rules.approvalRequiredCategories.map((c) => labels[c] ?? c).join(', ')}` : null,
          rules.merchantRule === 'REVIEW_UNVERIFIED' ? 'for unverified merchants' : null,
        ]
          .filter(Boolean)
          .join('; ') || 'Never'}
      </dd>
      {limits.length > 0 && (
        <>
          <dt>Purpose limits</dt>
          <dd>{limits.map(([c, v]) => `${labels[c] ?? c} ${formatInr(v)}`).join(', ')}</dd>
        </>
      )}
      <dt>Merchants</dt>
      <dd>{rules.merchantRule === 'VERIFIED_ONLY' ? 'Verified education merchants only' : 'Verified merchants; others with approval'}</dd>
      <dt>Daily limit</dt>
      <dd>{rules.maxTransactionsPerDay} payments</dd>
      <dt>GuardianAI</dt>
      <dd>
        Approval at risk ≥ {rules.riskApprovalThreshold}, flag at ≥ {rules.riskFlagThreshold}
      </dd>
    </dl>
  );
}
