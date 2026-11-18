import { useState } from 'react';
import { useResource } from '../../api';
import { TransactionsTable } from '../../components/TransactionsTable';
import { Card, ErrorNote, Field, Spinner, Stat } from '../../components/ui';
import { formatInr } from '../../format';
import type { DecisionOutcome, Transaction, TransactionStatus } from '../../types';
import { useInstitution } from './InstitutionApp';

const STATUSES: { value: TransactionStatus; label: string }[] = [
  { value: 'PENDING_REVIEW', label: 'Awaiting review' },
  { value: 'COMPLETED', label: 'Paid' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'PAYMENT_FAILED', label: 'Payment failed' },
  { value: 'PROCESSING', label: 'Processing' },
];

const OUTCOMES: { value: DecisionOutcome; label: string }[] = [
  { value: 'APPROVED', label: 'Approved' },
  { value: 'APPROVAL_REQUIRED', label: 'Approval required' },
  { value: 'FLAGGED', label: 'Flagged' },
  { value: 'REJECTED', label: 'Rejected' },
];

/** Every payment across the institution's grants, newest first. */
export function Payments() {
  const { meta } = useInstitution();
  const { data, error, loading } = useResource<{ transactions: Transaction[] }>('/institution/transactions');
  const [status, setStatus] = useState('');
  const [outcome, setOutcome] = useState('');
  const [search, setSearch] = useState('');

  if (!data) return error ? <ErrorNote error={error} /> : <div className="empty"><Spinner /></div>;

  const term = search.trim().toLowerCase();
  const shown = data.transactions.filter(
    (t) =>
      (!status || t.status === status) &&
      (!outcome || t.decision.outcome === outcome) &&
      (!term ||
        [t.id, t.grantId, t.merchant.name, t.merchant.vpa, t.student?.name ?? ''].some((v) => v.toLowerCase().includes(term))),
  );
  const paid = data.transactions.filter((t) => t.status === 'COMPLETED');
  const held = data.transactions.filter((t) => t.status === 'PENDING_REVIEW');

  return (
    <div className={loading ? 'reloading' : ''}>
      <div className="page-header">
        <div>
          <h1>Payments</h1>
          <p>Every payment request across your grants, with the decision and its reasons. Each decision is recorded on DRUNIX.</p>
        </div>
      </div>

      <div className="kpis">
        <Stat label="Payment requests" value={data.transactions.length} />
        <Stat label="Paid over UPI" value={formatInr(paid.reduce((s, t) => s + t.amountPaise, 0))} sub={`${paid.length} payment${paid.length === 1 ? '' : 's'}`} />
        <Stat label="On hold for review" value={formatInr(held.reduce((s, t) => s + t.amountPaise, 0))} sub={`${held.length} payment${held.length === 1 ? '' : 's'}`} />
        <Stat label="Rejected by rules or review" value={data.transactions.filter((t) => t.status === 'REJECTED').length} />
      </div>

      <Card title="All payments" subtitle={`${shown.length} of ${data.transactions.length} shown. Select a row for the full decision.`} className="flush">
        <div className="row" style={{ padding: '0 20px 16px' }}>
          <Field label="Status">
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Decision">
            <select className="input" value={outcome} onChange={(e) => setOutcome(e.target.value)}>
              <option value="">All decisions</option>
              {OUTCOMES.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Search">
            <input
              className="input"
              style={{ minWidth: 300 }}
              placeholder="Student, merchant, grant or payment ID"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </Field>
        </div>
        <TransactionsTable
          transactions={shown}
          labels={meta.categoryLabels}
          rules={meta.defaultRules}
          showStudent
          emptyText={data.transactions.length ? 'No payments match these filters.' : 'No payments yet.'}
        />
      </Card>
    </div>
  );
}
