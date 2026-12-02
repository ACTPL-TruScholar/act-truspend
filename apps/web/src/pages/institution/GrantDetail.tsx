import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, useResource } from '../../api';
import { BalanceBar } from '../../components/charts';
import { RulesEditor, RulesSummary } from '../../components/RulesEditor';
import { TransactionsTable } from '../../components/TransactionsTable';
import { Card, ChecksList, ErrorNote, Field, GrantStatusBadge, Hash, Modal, Spinner } from '../../components/ui';
import { CLAIM_LABELS, formatClaimValue, formatDate, formatDateTime } from '../../format';
import type { ConsentPolicy, Grant, SpendingRules, Transaction, VerificationCheck } from '../../types';
import { useInstitution } from './InstitutionApp';

interface Detail {
  grant: Grant;
  transactions: Transaction[];
  consentVersions: { version: number; policy: ConsentPolicy; policyHash: string; createdAt: string; ledgerTxId: string }[];
}

export function GrantDetail() {
  const { grantId } = useParams();
  const { meta } = useInstitution();
  const { data, error, loading, reload } = useResource<Detail>(`/institution/grants/${grantId}`);
  const [editing, setEditing] = useState(false);
  const [statusChange, setStatusChange] = useState<'SUSPENDED' | 'ACTIVE' | 'CLOSED' | null>(null);

  if (!data) return error ? <ErrorNote error={error} /> : <div className="empty"><Spinner /></div>;
  const { grant } = data;
  const open = grant.status !== 'CLOSED' && grant.status !== 'EXPIRED';

  return (
    <div className={loading ? 'reloading' : ''}>
      <div className="page-header">
        <div>
          <p className="small">
            <Link to="/institution/grants">← Grants</Link>
          </p>
          <h1 style={{ marginTop: 6 }}>
            {grant.student?.name} · {grant.programName}
          </h1>
          <p>
            <span className="mono">{grant.id}</span> · created {formatDate(grant.createdAt)} · valid {formatDate(grant.validFrom)} to {formatDate(grant.validUntil)}
          </p>
        </div>
        <div className="row">
          <GrantStatusBadge status={grant.status} />
          {open && (
            <button className="btn" onClick={() => setEditing(true)}>
              Edit rules
            </button>
          )}
          {grant.status === 'ACTIVE' && (
            <button className="btn" onClick={() => setStatusChange('SUSPENDED')}>
              Suspend
            </button>
          )}
          {grant.status === 'SUSPENDED' && (
            <button className="btn good" onClick={() => setStatusChange('ACTIVE')}>
              Resume
            </button>
          )}
          {open && (
            <button className="btn danger" onClick={() => setStatusChange('CLOSED')}>
              Close grant
            </button>
          )}
        </div>
      </div>

      <div className="grid-main">
        <div className="stack">
          <Card title="Balance">
            <BalanceBar total={grant.amountPaise} utilised={grant.utilisedPaise} held={grant.heldPaise} available={grant.availablePaise} />
            {grant.statusReason && <p className="small subtle" style={{ marginTop: 12 }}>Status reason: {grant.statusReason}</p>}
          </Card>
          <Card title="Payments" className="flush">
            <TransactionsTable transactions={data.transactions} labels={meta.categoryLabels} rules={grant.policy} />
          </Card>
          <LedgerCard grantId={grant.id} />
        </div>
        <div className="stack">
          <Card title="Eligibility">
            {grant.eligibility ? (
              <div className="stack">
                <p className="small subtle">Verified {formatDateTime(grant.eligibility.verifiedAt)} from a credential issued by <code>{grant.eligibility.issuerDid}</code>.</p>
                {grant.eligibility.identity && (
                  <p className="small subtle">
                    Aadhaar identity verified offline (OVSE{grant.eligibility.identity.provider === 'SIMULATED' ? ', simulated UIDAI' : ''}) {formatDateTime(grant.eligibility.identity.verifiedAt)} · result hash on DRUNIX <Hash value={grant.eligibility.identity.resultHash} />
                  </p>
                )}
                <div>
                  <div className="section-title">Shared by the student</div>
                  <dl className="kv">
                    {Object.entries(grant.eligibility.disclosedClaims).map(([k, v]) => (
                      <div key={k} style={{ display: 'contents' }}>
                        <dt>{CLAIM_LABELS[k] ?? k}</dt>
                        <dd>{formatClaimValue(v)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
                <ChecksList checks={grant.eligibility.checks} />
              </div>
            ) : (
              <p className="subtle">Waiting for the student to present their eligibility credential and accept the consent notice.</p>
            )}
          </Card>
          <Card title={`Consent policy v${grant.consentVersion}`} subtitle="Every version is anchored on DRUNIX by its hash.">
            <RulesSummary rules={grant.policy} labels={meta.categoryLabels} />
            <hr className="divider" />
            <table className="table">
              <thead>
                <tr>
                  <th>Version</th>
                  <th>Created</th>
                  <th>Policy hash</th>
                </tr>
              </thead>
              <tbody>
                {data.consentVersions.map((v) => (
                  <tr key={v.version}>
                    <td>v{v.version}</td>
                    <td>{formatDateTime(v.createdAt)}</td>
                    <td>
                      <Hash value={v.policyHash} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {grant.studentConsent && (
              <p className="small subtle" style={{ marginTop: 12 }}>
                Student accepted notice {grant.studentConsent.termsVersion} on {formatDateTime(grant.studentConsent.acceptedAt)}
                {grant.studentConsent.withdrawnAt && <> · withdrew on {formatDateTime(grant.studentConsent.withdrawnAt)}</>}
              </p>
            )}
          </Card>
        </div>
      </div>

      {editing && <EditRulesDialog grant={grant} onClose={() => setEditing(false)} onSaved={reload} />}
      {statusChange && <StatusDialog grant={grant} target={statusChange} onClose={() => setStatusChange(null)} onSaved={reload} />}
    </div>
  );
}

function LedgerCard({ grantId }: { grantId: string }) {
  const [result, setResult] = useState<{ verified: boolean; checks: VerificationCheck[]; onChain: unknown } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <Card
      title="On DRUNIX"
      subtitle="Reconcile this grant's off-chain record with the shared ledger."
      actions={
        <button
          className="btn small"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              setResult(await api.get(`/audit/grants/${grantId}`));
            } catch (err) {
              setError(err as Error);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? 'Checking…' : 'Reconcile'}
        </button>
      }
    >
      <ErrorNote error={error} />
      {result ? (
        <div className="stack">
          <ChecksList checks={result.checks} />
          <details>
            <summary className="small subtle">On-chain grant state</summary>
            <pre className="json">{JSON.stringify(result.onChain, null, 2)}</pre>
          </details>
        </div>
      ) : (
        <p className="small muted">The ledger holds the grant amount, validity, status, consent policy hash and a pseudonymous beneficiary reference, never the student's identity.</p>
      )}
    </Card>
  );
}

function EditRulesDialog({ grant, onClose, onSaved }: { grant: Grant; onClose: () => void; onSaved: () => void }) {
  const { meta } = useInstitution();
  const { eligibility: _eligibility, ...current } = grant.policy;
  const [rules, setRules] = useState<SpendingRules>(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <Modal
      title={`Edit consent rules (creates v${grant.consentVersion + 1})`}
      onClose={onClose}
      wide
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await api.put(`/institution/grants/${grant.id}/policy`, { rules });
                onSaved();
                onClose();
              } catch (err) {
                setError(err as Error);
              } finally {
                setBusy(false);
              }
            }}
          >
            Save and record on DRUNIX
          </button>
        </>
      }
    >
      <div className="stack">
        <RulesEditor rules={rules} onChange={setRules} meta={meta} />
        <ErrorNote error={error} />
      </div>
    </Modal>
  );
}

const STATUS_COPY = {
  SUSPENDED: { title: 'Suspend grant', action: 'Suspend', help: 'Payments are blocked until you resume the grant.', reason: 'Under review by grants office' },
  ACTIVE: { title: 'Resume grant', action: 'Resume', help: 'The student can make payments again.', reason: 'Review completed' },
  CLOSED: { title: 'Close grant', action: 'Close grant', help: 'This is permanent. Payments awaiting approval are rejected and the remaining balance is released.', reason: 'Programme completed' },
} as const;

function StatusDialog({ grant, target, onClose, onSaved }: { grant: Grant; target: 'SUSPENDED' | 'ACTIVE' | 'CLOSED'; onClose: () => void; onSaved: () => void }) {
  const copy = STATUS_COPY[target];
  const [reason, setReason] = useState<string>(copy.reason);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  return (
    <Modal
      title={copy.title}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            className={`btn ${target === 'CLOSED' ? 'danger' : 'primary'}`}
            disabled={busy || reason.trim().length < 3}
            onClick={async () => {
              setBusy(true);
              try {
                await api.post(`/institution/grants/${grant.id}/status`, { status: target, reason: reason.trim() });
                onSaved();
                onClose();
              } catch (err) {
                setError(err as Error);
              } finally {
                setBusy(false);
              }
            }}
          >
            {copy.action}
          </button>
        </>
      }
    >
      <div className="stack">
        <p>{copy.help}</p>
        <Field label="Reason (recorded on DRUNIX, so do not include personal data)">
          <input className="input" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <ErrorNote error={error} />
      </div>
    </Modal>
  );
}
