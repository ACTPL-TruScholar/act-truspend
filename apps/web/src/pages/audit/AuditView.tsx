import { useState } from 'react';
import { api, useResource } from '../../api';
import { CategoryBars } from '../../components/charts';
import { Badge, Card, ChecksList, Empty, ErrorNote, Field, Hash, Spinner, Stat } from '../../components/ui';
import { formatDateTime, formatInrCompact } from '../../format';
import type { BlockSummary, IntegrityReport, LedgerEvent, ProgrammeSummary, VerificationCheck } from '../../types';

const EVENT_TYPES = [
  'IssuerRegistered',
  'IssuerRevoked',
  'GrantCreated',
  'ConsentPolicyUpdated',
  'GrantActivated',
  'TransactionDecided',
  'TransactionReviewed',
  'UtilisationRecorded',
  'GrantStatusChanged',
];

const ON_LEDGER = ['Grant amount, validity and status', 'Consent policy hash and version', 'Pseudonymous beneficiary reference', 'Eligibility presentation and consent notice hashes', 'Payment decisions, risk score and reason codes', 'Approval outcomes and utilisation', 'Trusted credential issuers and their keys'];
const OFF_LEDGER = ['Student names, IDs and contact details', 'Full credentials and unrequested attributes', 'Free-text review notes (hash only)', 'UPI references (hash only)', 'Any payment outside the grant'];

interface Summary {
  institutions: { id: string; name: string; issuerDid: string }[];
  summary: ProgrammeSummary;
  ledger: { mode: 'local' | 'fabric'; network: string };
}

interface Reconciliation {
  verified: boolean;
  checks: VerificationCheck[];
}

/** Ledger explorer and reconciliation. Shows only pseudonymous, on-chain data and aggregates. */
export function AuditView() {
  const summary = useResource<Summary>('/audit/summary');
  const [eventType, setEventType] = useState('');
  const [grantFilter, setGrantFilter] = useState('');
  const query = new URLSearchParams({ limit: '200', ...(eventType ? { eventType } : {}), ...(/^[A-Za-z0-9_-]{3,64}$/.test(grantFilter.trim()) ? { grantId: grantFilter.trim() } : {}) });
  const events = useResource<{ events: LedgerEvent[] }>(`/audit/events?${query}`);
  const [integrity, setIntegrity] = useState<IntegrityReport | null>(null);
  const [checking, setChecking] = useState(false);
  const [selected, setSelected] = useState<LedgerEvent | null>(null);
  const [error, setError] = useState<Error | null>(null);

  const verifyChain = async () => {
    setChecking(true);
    setError(null);
    try {
      setIntegrity(await api.get<IntegrityReport>('/audit/integrity'));
    } catch (err) {
      setError(err as Error);
    } finally {
      setChecking(false);
    }
  };

  const s = summary.data?.summary;
  const localLedger = summary.data?.ledger.mode === 'local';
  return (
    <div>
      <div className="page-header">
        <div>
          <h1>DRUNIX ledger</h1>
          <p>
            {summary.data ? `${summary.data.ledger.network} · ` : ''}shared, tamper-evident record of grants, consent and payment decisions. No personal data is stored on it.
          </p>
        </div>
        <button className="btn primary" onClick={verifyChain} disabled={checking}>
          {checking ? 'Verifying…' : 'Verify ledger integrity'}
        </button>
      </div>
      <ErrorNote error={error ?? summary.error ?? events.error} />

      {integrity && (
        <div className={`callout ${integrity.verified ? 'good' : 'critical'}`} style={{ marginBottom: 16 }} role="status">
          {integrity.verified ? (
            <>
              <strong>✓ Ledger verified.</strong>{' '}
              {integrity.blockCount !== null && <>All {integrity.blockCount} blocks have intact hash links and valid endorsement signatures. </>}
              {integrity.headHash && (
                <>
                  Head <Hash value={integrity.headHash} />.{' '}
                </>
              )}
              {integrity.note}
            </>
          ) : (
            <>
              <strong>✕ Tampering detected</strong> at block {integrity.brokenAt?.blockNumber}: {integrity.brokenAt?.reason}.
            </>
          )}
          <span className="muted small"> Checked {formatDateTime(integrity.checkedAt)}.</span>
        </div>
      )}

      {s && (
        <div className="kpis">
          <Stat label="Grants" value={s.grants.total} sub={`${s.grants.byStatus.ACTIVE ?? 0} active`} />
          <Stat label="Committed" value={formatInrCompact(s.committedPaise)} />
          <Stat label="Utilised" value={formatInrCompact(s.utilisedPaise)} sub={`${s.payments.completed} UPI payments`} />
          <Stat label="Sent to a person" value={s.decisions.FLAGGED + s.decisions.APPROVAL_REQUIRED} sub={`${s.decisions.FLAGGED} flagged · ${s.decisions.APPROVAL_REQUIRED} approval`} />
          <Stat label="Rejected by rules" value={s.decisions.REJECTED} />
        </div>
      )}

      <div className="grid-main">
        <Card title="Ledger events" subtitle="Newest first. Select an event to inspect it and reconcile it with the off-chain record." className="flush">
          <div className="row" style={{ padding: '0 20px 16px' }}>
            <Field label="Event">
              <select className="input" value={eventType} onChange={(e) => setEventType(e.target.value)}>
                <option value="">All events</option>
                {EVENT_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field label="Grant ID">
              <input className="input" placeholder="GRANT-…" value={grantFilter} onChange={(e) => setGrantFilter(e.target.value)} />
            </Field>
          </div>
          {!events.data ? (
            <div className="empty"><Spinner /></div>
          ) : events.data.events.length === 0 ? (
            <Empty>No events match.</Empty>
          ) : (
            <div className={`table-wrap ${events.loading ? 'reloading' : ''}`}>
              <table className="table">
                <thead>
                  <tr>
                    <th className="num">Block</th>
                    <th>Time (IST)</th>
                    <th>Event</th>
                    <th>Grant / payment</th>
                    <th>Tx</th>
                  </tr>
                </thead>
                <tbody>
                  {events.data.events.map((e) => (
                    <tr
                      key={e.txId}
                      className={`clickable ${selected?.txId === e.txId ? 'selected' : ''}`}
                      tabIndex={0}
                      onClick={() => setSelected(e)}
                      onKeyDown={(k) => k.key === 'Enter' && setSelected(e)}
                    >
                      <td className="num">{e.blockNumber ?? '—'}</td>
                      <td>{formatDateTime(e.timestamp)}</td>
                      <td>
                        <span className="cell-primary">{e.eventType}</span>
                      </td>
                      <td className="mono small">
                        {e.grantId ?? '—'}
                        {e.txnRef && <div className="cell-sub">{e.txnRef}</div>}
                      </td>
                      <td>
                        <Hash value={e.txId} length={8} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="stack">
          {selected ? <EventDetail event={selected} /> : <Card title="Event detail"><p className="subtle">Select a ledger event.</p></Card>}
          {s && s.byCategory.some((c) => c.utilisedPaise > 0) && (
            <Card title="Utilisation by purpose">
              <CategoryBars rows={s.byCategory.map((c) => ({ label: c.label, value: c.utilisedPaise, count: c.count }))} />
            </Card>
          )}
          <Card title="What is on the ledger">
            <div className="stack" style={{ gap: 12 }}>
              <ul className="reasons">
                {ON_LEDGER.map((t) => (
                  <li key={t}>
                    <span className="reason-icon PASS">✓</span>
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
              <div className="section-title">Never on the ledger</div>
              <ul className="reasons">
                {OFF_LEDGER.map((t) => (
                  <li key={t}>
                    <span className="reason-icon REJECT">✕</span>
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        </div>
      </div>

      {localLedger && (
        <div style={{ marginTop: 16 }}>
          <BlocksCard />
        </div>
      )}
    </div>
  );
}

/**
 * Hash-linked blocks of the local DRUNIX simulator. A DRUNIX network does not expose block listing
 * to the API (its Lite Peers keep no ledger), so this card appears in local mode only.
 */
function BlocksCard() {
  const { data, error } = useResource<{ blocks: BlockSummary[] | null }>('/audit/blocks?limit=25');
  return (
    <Card title="Latest blocks" subtitle="Each block commits one transaction and links to the previous block's hash." className="flush">
      <ErrorNote error={error} />
      {!data ? (
        !error && <div className="empty"><Spinner /></div>
      ) : !data.blocks?.length ? (
        <Empty>No blocks yet.</Empty>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th className="num">Block</th>
                <th>Time (IST)</th>
                <th>Event</th>
                <th>Block hash</th>
                <th>Previous hash</th>
                <th>Endorsed by</th>
              </tr>
            </thead>
            <tbody>
              {data.blocks.map((b) => (
                <tr key={b.blockNumber}>
                  <td className="num">{b.blockNumber}</td>
                  <td>{formatDateTime(b.timestamp)}</td>
                  <td>
                    <span className="cell-primary">{b.eventType}</span>
                    <div className="cell-sub mono">{b.fn}</div>
                  </td>
                  <td>
                    <Hash value={b.hash} length={10} />
                  </td>
                  <td>
                    <Hash value={b.prevHash} length={10} />
                  </td>
                  <td className="mono small">{b.endorsedBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function EventDetail({ event }: { event: LedgerEvent }) {
  const [result, setResult] = useState<Reconciliation | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [forTx, setForTx] = useState(event.txId);
  if (forTx !== event.txId) {
    setForTx(event.txId);
    setResult(null);
    setError(null);
  }

  const reconcile = async () => {
    setBusy(true);
    setError(null);
    try {
      setResult(event.txnRef ? await api.get<Reconciliation>(`/audit/transactions/${event.txnRef}/verify`) : await api.get<Reconciliation>(`/audit/grants/${event.grantId}`));
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card
      title={event.eventType}
      subtitle={`Block ${event.blockNumber ?? '—'} · ${formatDateTime(event.timestamp)}`}
      actions={
        (event.txnRef || event.grantId) && (
          <button className="btn small" onClick={reconcile} disabled={busy}>
            {busy ? 'Checking…' : event.txnRef ? 'Verify payment record' : 'Reconcile grant'}
          </button>
        )
      }
    >
      <div className="stack">
        <dl className="kv">
          <dt>Function</dt>
          <dd className="mono">{event.fn}</dd>
          <dt>Transaction</dt>
          <dd>
            <Hash value={event.txId} length={16} />
          </dd>
          {event.blockHash && (
            <>
              <dt>Block hash</dt>
              <dd>
                <Hash value={event.blockHash} length={16} />
              </dd>
            </>
          )}
        </dl>
        <ErrorNote error={error} />
        {result && (
          <div className="stack" style={{ gap: 8 }}>
            {result.verified ? <Badge tone="good" icon="✓">Off-chain record matches DRUNIX</Badge> : <Badge tone="critical" icon="✕">Mismatch found</Badge>}
            <ChecksList checks={result.checks} />
          </div>
        )}
        <details open>
          <summary className="small subtle">On-chain data</summary>
          <pre className="json">{JSON.stringify(event.data, null, 2)}</pre>
        </details>
      </div>
    </Card>
  );
}
