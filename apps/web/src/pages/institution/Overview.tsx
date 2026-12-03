import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, useResource } from '../../api';
import { CategoryBars } from '../../components/charts';
import { TransactionsTable } from '../../components/TransactionsTable';
import { Card, DecisionBadge, ErrorNote, Modal, Spinner, Stat } from '../../components/ui';
import { formatInr, formatInrCompact } from '../../format';
import type { DecisionOutcome, ProgrammeSummary, Transaction } from '../../types';
import { useInstitution } from './InstitutionApp';

interface OverviewData {
  institution: { id: string; name: string; issuerDid: string; disbursementVpa: string; sponsorName: string };
  summary: ProgrammeSummary;
  recentTransactions: Transaction[];
}

export function Overview() {
  const { meta, pendingCount, refreshPending } = useInstitution();
  const { data, error, loading, reload } = useResource<OverviewData>('/institution/overview');
  const [resetting, setResetting] = useState(false);

  if (!data) return error ? <ErrorNote error={error} /> : <div className="empty"><Spinner /></div>;
  const { summary } = data;
  const share = summary.committedPaise ? Math.round((summary.utilisedPaise / summary.committedPaise) * 100) : 0;
  const decisions = Object.entries(summary.decisions) as [DecisionOutcome, number][];
  const totalDecisions = decisions.reduce((s, [, n]) => s + n, 0);

  return (
    <div className={loading ? 'reloading' : ''}>
      <div className="page-header">
        <div>
          <h1>{data.institution.name}</h1>
          <p>
            Learning grants funded by {data.institution.sponsorName} · disbursed from <code>{data.institution.disbursementVpa}</code>
          </p>
        </div>
        <div className="row">
          {meta.demoResetEnabled && (
            <button className="btn ghost small" onClick={() => setResetting(true)}>
              Reset demo data
            </button>
          )}
          <Link className="btn primary" to="/institution/grants?new=1">
            New grant
          </Link>
        </div>
      </div>

      <div className="kpis">
        <Stat label="Grants issued" value={summary.grants.total} sub={`${summary.grants.byStatus.ACTIVE ?? 0} active · ${summary.grants.byStatus.PENDING_ELIGIBILITY ?? 0} awaiting eligibility`} />
        <Stat label="Committed" value={formatInrCompact(summary.committedPaise)} />
        <Stat label="Utilised" value={formatInrCompact(summary.utilisedPaise)} sub={`${share}% of committed`} />
        <Stat label="Available to students" value={formatInrCompact(summary.availablePaise)} sub={summary.heldPaise ? `${formatInr(summary.heldPaise)} on hold` : 'Nothing on hold'} />
        <Stat
          label="Awaiting approval"
          value={pendingCount}
          sub={
            pendingCount ? (
              <Link to="/institution/approvals">Review now</Link>
            ) : (
              'All clear'
            )
          }
        />
      </div>

      <div className="overview-grid" style={{ marginBottom: 16 }}>
        <Card title="Granted by purpose" subtitle={`Most each purpose may use across ${summary.grants.total} grant${summary.grants.total === 1 ? '' : 's'}`}>
          <CategoryBars unit="grant" rows={summary.byCategory.map((c) => ({ label: c.label, value: c.grantedPaise, count: c.grants }))} />
          <p className="small muted" style={{ marginTop: 12 }}>
            Purposes share each grant's amount, so these can add up to more than the {formatInrCompact(summary.committedPaise)} committed.
          </p>
        </Card>
        <Card title="Utilisation by purpose" subtitle="Completed payments across all grants">
          <CategoryBars rows={summary.byCategory.map((c) => ({ label: c.label, value: c.utilisedPaise, count: c.count }))} />
        </Card>
        <Card title="Payment decisions" subtitle={`${totalDecisions} decision${totalDecisions === 1 ? '' : 's'} recorded on DRUNIX`}>
          <table className="table">
            <tbody>
              {decisions.map(([outcome, n]) => (
                <tr key={outcome}>
                  <td>
                    <DecisionBadge outcome={outcome} />
                  </td>
                  <td className="num">{n}</td>
                  <td className="num muted">{totalDecisions ? Math.round((n / totalDecisions) * 100) : 0}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="small muted" style={{ marginTop: 12 }}>
            Reviews: {summary.reviews.approved} approved, {summary.reviews.rejected} rejected · UPI: {summary.payments.completed} paid, {summary.payments.failed} failed
          </p>
        </Card>
      </div>

      <Card title="Recent payments" className="flush" actions={<Link to="/institution/payments" className="btn small">All payments</Link>}>
        <TransactionsTable transactions={data.recentTransactions} labels={meta.categoryLabels} showStudent rules={meta.defaultRules} />
      </Card>

      {resetting && (
        <ResetDialog
          ledgerMode={meta.ledger.mode}
          onClose={() => setResetting(false)}
          onDone={() => {
            void reload();
            refreshPending();
          }}
        />
      )}
    </div>
  );
}

function ResetDialog({ ledgerMode, onClose, onDone }: { ledgerMode: 'local' | 'fabric'; onClose: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <Modal
      title="Reset demo data?"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn danger"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await api.post('/dev/reset');
                onDone();
                onClose();
              } catch (err) {
                setError(err as Error);
              } finally {
                setBusy(false);
              }
            }}
          >
            Reset everything
          </button>
        </>
      }
    >
      <div className="stack">
        {ledgerMode === 'local' ? (
          <p>This deletes every grant, payment and credential, clears the local DRUNIX ledger and reloads the synthetic starting data. Signing keys are kept.</p>
        ) : (
          <p>
            This deletes every grant, payment and credential in the off-chain database and reloads the synthetic starting data. The DRUNIX network keeps its
            ledger: earlier transactions stay on it, as on any blockchain. Signing keys are kept.
          </p>
        )}
        <ErrorNote error={error} />
      </div>
    </Modal>
  );
}
