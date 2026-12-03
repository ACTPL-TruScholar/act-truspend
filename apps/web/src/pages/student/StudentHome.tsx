import { useEffect, useState } from 'react';
import { api, useResource } from '../../api';
import { BalanceBar } from '../../components/charts';
import { Layout } from '../../components/Layout';
import { RulesSummary } from '../../components/RulesEditor';
import { TransactionsTable } from '../../components/TransactionsTable';
import { Badge, Card, ChecksList, Empty, ErrorNote, GrantStatusBadge, Hash, Modal, Spinner } from '../../components/ui';
import { CLAIM_LABELS, formatClaimValue, formatDate, formatDateTime, formatInr } from '../../format';
import type { Grant, Merchant, Meta, Transaction, WalletCredential } from '../../types';
import { EligibilityFlow } from './EligibilityFlow';
import { PayForm } from './PayForm';

interface Overview {
  student: { id: string; name: string; programme: string; institution: string };
  grants: Grant[];
  wallet: { holderDid: string; credentials: WalletCredential[] };
}

export function StudentHome() {
  const overview = useResource<Overview>('/student/overview');
  const meta = useResource<Meta>('/meta');
  const merchants = useResource<{ merchants: Merchant[] }>('/merchants');
  const [selected, setSelected] = useState<string | null>(null);

  const grants = overview.data?.grants ?? [];
  const grant = grants.find((g) => g.id === selected) ?? grants.find((g) => g.status === 'ACTIVE' || g.status === 'PENDING_ELIGIBILITY') ?? grants[0];
  const detail = useResource<{ grant: Grant; transactions: Transaction[] }>(grant ? `/student/grants/${grant.id}` : null);

  const refresh = () => {
    void overview.reload();
    void detail.reload();
  };

  useEffect(() => {
    const refreshWallet = () => { void overview.reload(); };
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') refreshWallet(); }, 15_000);
    window.addEventListener('focus', refreshWallet);
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refreshWallet); };
  }, [overview.reload]);

  const nav = [{ to: '/student', label: 'My grants', end: true }];
  if (!overview.data || !meta.data) {
    return (
      <Layout nav={nav}>
        <ErrorNote error={overview.error ?? meta.error} />
        {!overview.error && <div className="empty"><Spinner /></div>}
      </Layout>
    );
  }
  const { student, wallet } = overview.data;
  const labels = meta.data.categoryLabels;
  const credential = wallet.credentials.find((c) => c.status === 'ACTIVE' && Date.parse(c.validUntil) > Date.now());

  return (
    <Layout nav={nav}>
      <div className="page-header">
        <div>
          <h1>Hello, {student.name.split(' ')[0]}</h1>
          <p>
            {student.institution} · {student.programme}
          </p>
        </div>
        {grants.length > 1 && (
          <div className="chips" role="tablist" aria-label="Your grants">
            {grants.map((g) => (
              <button key={g.id} role="tab" aria-selected={g.id === grant?.id} className={`btn small ${g.id === grant?.id ? 'primary' : ''}`} onClick={() => setSelected(g.id)}>
                {g.programName} · {g.status.toLowerCase().replace('_', ' ')}
              </button>
            ))}
          </div>
        )}
      </div>

        <div className="grid-main">
          <div className="stack">
            {!grant ? <Card><Empty>You have no grants yet. Your identity credentials are available in your wallet. When your institution creates a grant, it will appear here.</Empty></Card> : <>
            <GrantCard grant={grant} labels={labels} credential={credential} onChanged={refresh} />
            {grant.status === 'ACTIVE' && merchants.data && (
              <Card title="Make a payment" subtitle="Each payment is checked against your grant rules and AI-Powered Risk Intelligence before it reaches UPI.">
                <PayForm grant={grant} merchants={merchants.data.merchants} labels={labels} onPaid={refresh} />
              </Card>
            )}
            <Card title="Payments" subtitle="Select a payment to see exactly why it was approved, sent for approval or declined." className="flush">
              <div className={detail.loading ? 'reloading' : ''}>
                <TransactionsTable transactions={detail.data?.transactions ?? []} labels={labels} rules={grant.policy} />
              </div>
            </Card>
            </>}
          </div>
          <div className="stack">
            <WalletCard wallet={wallet} onRefresh={() => void overview.reload()} />
            <Card title="What your institution can see">
              <ul className="reasons">
                <li>
                  <span className="reason-icon PASS">✓</span>
                  <span>Payments made with this grant and the reason for each decision.</span>
                </li>
                <li>
                  <span className="reason-icon PASS">✓</span>
                  <span>
                    Only the credential attributes you shared:{' '}
                    {grant?.eligibility ? Object.keys(grant.eligibility.disclosedClaims).map((k) => CLAIM_LABELS[k] ?? k).join(', ') : 'none yet'}.
                  </span>
                </li>
                <li>
                  <span className="reason-icon REJECT">✕</span>
                  <span>Your other bank or UPI payments, which never pass through TruSpend.</span>
                </li>
                <li>
                  <span className="reason-icon REJECT">✕</span>
                  <span>Your name or student ID on the shared ledger: DRUNIX only holds a pseudonymous reference.</span>
                </li>
              </ul>
            </Card>
          </div>
        </div>
    </Layout>
  );
}

function GrantCard({ grant, labels, credential, onChanged }: { grant: Grant; labels: Record<string, string>; credential: WalletCredential | undefined; onChanged: () => void }) {
  const [verifying, setVerifying] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [showRules, setShowRules] = useState(false);
  return (
    <Card
      title={grant.programName}
      subtitle={`${grant.institution.name} · funded by ${grant.sponsorName}`}
      actions={<GrantStatusBadge status={grant.status} />}
    >
      <div className="stack">
        <div>
          <div className="stat-label">Available to spend</div>
          <div className="hero-figure">{formatInr(grant.availablePaise)}</div>
          <div className="subtle small">of {formatInr(grant.amountPaise)} · valid until {formatDate(grant.validUntil)} ({grant.daysRemaining} days left)</div>
        </div>
        <BalanceBar total={grant.amountPaise} utilised={grant.utilisedPaise} held={grant.heldPaise} available={grant.availablePaise} />
        <div className="chips" aria-label="Permitted purposes">
          {grant.policy.permittedCategories.map((c) => (
            <span className="chip" key={c}>
              {labels[c] ?? c}
            </span>
          ))}
        </div>

        {grant.status === 'PENDING_ELIGIBILITY' && (
          <div className="callout info spread">
            <span>Prove your eligibility with your student credential to activate this grant. You choose what to share.</span>
            <button className="btn primary" onClick={() => setVerifying(true)}>
              Verify eligibility
            </button>
          </div>
        )}
        {(grant.status === 'CLOSED' || grant.status === 'SUSPENDED' || grant.status === 'EXPIRED') && grant.statusReason && (
          <div className="callout">Status reason: {grant.statusReason}</div>
        )}

        <div className="spread small">
          <span className="subtle">
            Consent policy v{grant.consentVersion}
            {grant.studentConsent && <> · you consented on {formatDate(grant.studentConsent.acceptedAt)}</>}
          </span>
          <span className="row" style={{ gap: 4 }}>
            <button className="btn ghost small" onClick={() => setShowRules(!showRules)} aria-expanded={showRules}>
              {showRules ? 'Hide rules' : 'Grant rules'}
            </button>
            {(grant.status === 'ACTIVE' || grant.status === 'SUSPENDED' || grant.status === 'PENDING_ELIGIBILITY') && (
              <button className="btn ghost small" onClick={() => setWithdrawing(true)}>
                {grant.status === 'PENDING_ELIGIBILITY' ? 'Decline grant' : 'Withdraw consent'}
              </button>
            )}
          </span>
        </div>
        {showRules && (
          <div className="stack">
            <RulesSummary rules={grant.policy} labels={labels} />
            {grant.eligibility && (
              <div>
                <div className="section-title">Eligibility verified {formatDateTime(grant.eligibility.verifiedAt)}</div>
                <ChecksList checks={grant.eligibility.checks} />
              </div>
            )}
          </div>
        )}
      </div>
      {verifying && <EligibilityFlow grant={grant} credential={credential} onClose={() => setVerifying(false)} onDone={onChanged} />}
      {withdrawing && <WithdrawDialog grant={grant} onClose={() => setWithdrawing(false)} onDone={onChanged} />}
    </Card>
  );
}

function WithdrawDialog({ grant, onClose, onDone }: { grant: Grant; onClose: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const declining = grant.status === 'PENDING_ELIGIBILITY';
  const confirm = async () => {
    setBusy(true);
    try {
      await api.post(`/student/grants/${grant.id}/withdraw-consent`);
      onDone();
      onClose();
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      title={declining ? 'Decline this grant?' : 'Withdraw consent?'}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>
            Keep grant
          </button>
          <button className="btn danger" onClick={confirm} disabled={busy}>
            {declining ? 'Decline grant' : 'Withdraw and close grant'}
          </button>
        </>
      }
    >
      <div className="stack">
        <p>
          {declining
            ? 'The grant will be closed and no eligibility data will be shared.'
            : `The grant closes immediately and no further payments can be made. ${formatInr(grant.availablePaise)} will remain unused. Payments awaiting approval are cancelled; completed payments stay on the audit record.`}
        </p>
        <ErrorNote error={error} />
      </div>
    </Modal>
  );
}

function WalletCard({ wallet, onRefresh }: { wallet: Overview['wallet']; onRefresh: () => void }) {
  return (
    <Card title="Your wallet" subtitle="Your institution-issued identity credentials. Choose which attributes to share for grant eligibility." actions={<button className="btn small" onClick={onRefresh}>Refresh</button>}>
      {wallet.credentials.length === 0 && <Empty>No credentials yet.</Empty>}
      <div className="stack">
      {wallet.credentials.map((c) => <WalletEntry key={c.credentialId} credential={c} />)}
      </div>
      <div className="small muted">Wallet DID <Hash value={wallet.holderDid} length={18} /></div>
    </Card>
  );
}

function WalletEntry({ credential: c }: { credential: WalletCredential }) {
  const [open, setOpen] = useState(false);
  const [showJson, setShowJson] = useState(false);
  const expired = Date.parse(c.validUntil) <= Date.now();
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(c.verifiableCredential, null, 2)], { type: 'application/vc+ld+json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${c.credentialId}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
        <div className="stack" style={{ gap: 10 }}>
          <div className="spread">
            <div>
              <strong>Student identity & eligibility credential</strong>
              <div className="small subtle">
                {c.issuer.name} · valid until {formatDate(c.validUntil)}
              </div>
              <div className="cell-sub">{c.format === 'bbs-2023' ? 'BBS · bbs-2023' : 'SD-JWT · legacy'} · {c.credentialId}</div>
            </div>
            {c.status === 'ACTIVE' && !expired ? (
              <Badge tone="good" icon="✓">
                Valid
              </Badge>
            ) : (
              <Badge tone="critical" icon="✕">
                {c.status === 'REVOKED' ? 'Revoked' : expired ? 'Expired' : 'Unknown status'}
              </Badge>
            )}
          </div>
          {c.status === 'REVOKED' && <div className="callout critical">Revoked by your institution{c.revokedAt ? ` on ${formatDateTime(c.revokedAt)}` : ''}.{c.revocationReason ? ` ${c.revocationReason}` : ''}</div>}
          <button className="btn ghost small" onClick={() => setOpen(!open)} aria-expanded={open} style={{ alignSelf: 'flex-start' }}>
            {open ? 'Hide attributes' : `Show ${c.claims.length} attributes`}
          </button>
          {open && (
            <div className="stack">
            <dl className="kv">
              <dt>Issued</dt><dd>{formatDateTime(c.validFrom)}</dd>
              <dt>Valid until</dt><dd>{formatDate(c.validUntil)}</dd>
              {c.claims.map((claim) => (
                <div key={claim.name} style={{ display: 'contents' }}>
                  <dt>{CLAIM_LABELS[claim.name] ?? claim.name}</dt>
                  <dd>{formatClaimValue(claim.value)}</dd>
                </div>
              ))}
            </dl>
            {c.verifiableCredential && <div className="stack">
              <dl className="kv">
                <dt>Signature</dt><dd>{c.verifiableCredential.proof.cryptosuite} · {c.verifiableCredential.proof.type}</dd>
                <dt>Issuer key</dt><dd className="credential-id">{c.verifiableCredential.proof.verificationMethod}</dd>
                <dt>Credential ID</dt><dd className="credential-id">{c.verifiableCredential.id}</dd>
              </dl>
              <div className="row">
                <button className="btn small" onClick={() => setShowJson(!showJson)} aria-expanded={showJson}>{showJson ? 'Hide signed VC' : 'View signed VC'}</button>
                <button className="btn small" onClick={download}>Download VC</button>
              </div>
              {showJson && <pre className="json" tabIndex={0} aria-label="Signed verifiable credential">{JSON.stringify(c.verifiableCredential, null, 2)}</pre>}
            </div>}
            </div>
          )}
        </div>
  );
}
