import { Fragment, useState } from 'react';
import { formatDateTime, formatInr } from '../format';
import type { SpendingRules, Transaction } from '../types';
import { DecisionDetail } from './decision';
import { DecisionBadge, Empty, TxnStatusBadge } from './ui';

/** Payment history; each row expands into the full, explainable decision. */
export function TransactionsTable({
  transactions,
  labels,
  rules,
  showStudent,
  emptyText = 'No payments yet.',
}: {
  transactions: Transaction[];
  labels: Record<string, string>;
  rules?: SpendingRules;
  showStudent?: boolean;
  emptyText?: string;
}) {
  const [open, setOpen] = useState<string | null>(null);
  if (transactions.length === 0) return <Empty>{emptyText}</Empty>;
  const columns = showStudent ? 7 : 6;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Date (IST)</th>
            {showStudent && <th>Student</th>}
            <th>Merchant</th>
            <th>Purpose</th>
            <th className="num">Amount</th>
            <th>Decision</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {transactions.map((t) => (
            <Fragment key={t.id}>
              <tr
                className={`clickable ${open === t.id ? 'selected' : ''}`}
                onClick={() => setOpen(open === t.id ? null : t.id)}
                tabIndex={0}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setOpen(open === t.id ? null : t.id))}
                aria-expanded={open === t.id}
              >
                <td>
                  <div className="cell-primary">{formatDateTime(t.createdAt)}</div>
                  <div className="cell-sub mono">{t.id}</div>
                </td>
                {showStudent && <td>{t.student?.name ?? '—'}</td>}
                <td>
                  <div className="cell-primary">
                    {t.merchant.name} {t.merchant.verified && <span title="Verified education merchant" aria-label="Verified">✓</span>}
                  </div>
                  <div className="cell-sub">{t.merchant.vpa}</div>
                </td>
                <td>{labels[t.category] ?? t.category}</td>
                <td className="num">{formatInr(t.amountPaise)}</td>
                <td>
                  <DecisionBadge outcome={t.decision.outcome} />
                </td>
                <td>
                  <TxnStatusBadge status={t.status} />
                </td>
              </tr>
              {open === t.id && (
                <tr className="txn-row-detail">
                  <td colSpan={columns}>
                    <DecisionDetail txn={t} rules={rules} />
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
