import { useEffect, useState } from 'react';
import { api, ApiError } from '../../api';
import { ChecksList, ErrorNote, Hash, Modal, Spinner } from '../../components/ui';
import { CLAIM_LABELS, formatClaimValue, formatDateTime } from '../../format';
import type { Grant, VerificationCheck, WalletCredential } from '../../types';

interface EligibilityRequest {
  challengeId: string;
  nonce: string;
  audience: string;
  expiresAt: string;
  credentialType: string;
  trustedIssuers: { did: string; name: string }[];
  claims: { name: string; required: boolean; purpose: string; expected?: unknown }[];
  terms: { version: string; title: string; sections: { heading: string; body: string }[]; hash: string };
}

interface Verification {
  verified: boolean;
  checks: VerificationCheck[];
  disclosedClaims: Record<string, unknown>;
  discardedClaims: string[];
}

type Step = 'request' | 'consent' | 'result';

/**
 * The student's side of eligibility: the verifier asks for specific claims, the student chooses
 * what to share from their wallet, reads the consent notice, and the presentation is verified.
 */
export function EligibilityFlow({ grant, credential, onClose, onDone }: { grant: Grant; credential: WalletCredential | undefined; onClose: () => void; onDone: () => void }) {
  const [step, setStep] = useState<Step>('request');
  const [request, setRequest] = useState<EligibilityRequest | null>(null);
  const [disclose, setDisclose] = useState<Set<string>>(new Set());
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [result, setResult] = useState<{ ok: boolean; verification: Verification | null; txId?: string } | null>(null);

  const start = async () => {
    setError(null);
    setStep('request');
    setAccepted(false);
    try {
      const r = await api.post<EligibilityRequest>(`/student/grants/${grant.id}/eligibility/request`);
      setRequest(r);
      setDisclose(new Set(r.claims.filter((c) => c.required).map((c) => c.name)));
    } catch (err) {
      setError(err as Error);
    }
  };

  // Request a fresh challenge once when the dialog opens.
  useEffect(() => {
    void start();
  }, [grant.id]);

  const submit = async () => {
    if (!request || !credential) return;
    setBusy(true);
    setError(null);
    try {
      const presented = await api.post<{ presentation: string }>('/student/wallet/present', {
        credentialId: credential.credentialId,
        disclose: [...disclose],
        nonce: request.nonce,
        audience: request.audience,
      });
      const verified = await api.post<{ grant: Grant; verification: Verification }>(`/student/grants/${grant.id}/eligibility/verify`, {
        challengeId: request.challengeId,
        presentation: presented.presentation,
        consentAccepted: accepted,
        termsHash: request.terms.hash,
      });
      setResult({ ok: true, verification: verified.verification, txId: verified.grant.ledger.activatedTxId });
      setStep('result');
      onDone();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'ELIGIBILITY_NOT_VERIFIED') {
        setResult({ ok: false, verification: (err.details as { verification: Verification }).verification });
        setStep('result');
      } else {
        setError(err as Error);
      }
    } finally {
      setBusy(false);
    }
  };

  const requested = new Set(request?.claims.map((c) => c.name) ?? []);
  const walletValue = (name: string) => credential?.claims.find((c) => c.name === name)?.value;
  const withheld = credential?.claims.filter((c) => !requested.has(c.name)) ?? [];

  const steps: { id: Step; label: string }[] = [
    { id: 'request', label: 'Choose what to share' },
    { id: 'consent', label: 'Consent' },
    { id: 'result', label: 'Verification' },
  ];
  const stepIndex = steps.findIndex((s) => s.id === step);

  const footer =
    step === 'request' ? (
      <>
        <button className="btn" onClick={onClose}>
          Cancel
        </button>
        <button className="btn primary" disabled={!request || !credential} onClick={() => setStep('consent')}>
          Next: review consent
        </button>
      </>
    ) : step === 'consent' ? (
      <>
        <button className="btn" onClick={() => setStep('request')} disabled={busy}>
          Back
        </button>
        <button className="btn primary" disabled={!accepted || busy} onClick={submit}>
          {busy ? 'Verifying…' : 'Share and verify'}
        </button>
      </>
    ) : result?.ok ? (
      <button className="btn primary" onClick={onClose}>
        Done
      </button>
    ) : (
      <>
        <button className="btn" onClick={onClose}>
          Close
        </button>
        <button className="btn primary" onClick={start}>
          Try again
        </button>
      </>
    );

  return (
    <Modal title="Verify eligibility and activate your grant" onClose={onClose} footer={footer} wide>
      <div className="steps" aria-label="Progress">
        {steps.map((s, i) => (
          <span key={s.id} className="row" style={{ gap: 8 }}>
            {i > 0 && <span className="step-sep">—</span>}
            <span className={`step ${i === stepIndex ? 'active' : i < stepIndex ? 'done' : ''}`}>
              <span className="num">{i < stepIndex ? '✓' : i + 1}</span>
              {s.label}
            </span>
          </span>
        ))}
      </div>
      <ErrorNote error={error} />
      {!credential && <div className="callout critical">Your wallet has no eligibility credential. Ask your institution's registrar to issue one.</div>}
      {!request && !error && (
        <div className="empty">
          <Spinner />
        </div>
      )}

      {request && step === 'request' && (
        <div className="stack">
          <div className="callout info">
            <strong>TruSpend Verifier</strong> is asking for your <strong>{request.credentialType}</strong> issued by {request.trustedIssuers.map((i) => i.name).join(', ')}. Only the attributes
            below leave your wallet; the presentation is signed by your wallet key for this request only (expires {formatDateTime(request.expiresAt)}).
          </div>
          <div>
            <div className="section-title">Requested</div>
            <div className="claim-list">
              {request.claims.map((c) => (
                <label className="claim" key={c.name}>
                  <span className="check">
                    <input
                      type="checkbox"
                      checked={disclose.has(c.name)}
                      disabled={c.required}
                      onChange={() => {
                        const next = new Set(disclose);
                        if (next.has(c.name)) next.delete(c.name);
                        else next.add(c.name);
                        setDisclose(next);
                      }}
                    />
                    <span>
                      <strong>{CLAIM_LABELS[c.name] ?? c.name}</strong> {c.required ? <span className="muted small">· required</span> : <span className="muted small">· optional</span>}
                      <div className="claim-purpose">{c.purpose}</div>
                    </span>
                  </span>
                  <span>{walletValue(c.name) === undefined ? '—' : formatClaimValue(walletValue(c.name))}</span>
                </label>
              ))}
            </div>
          </div>
          {withheld.length > 0 && (
            <div>
              <div className="section-title">Not requested: stays in your wallet</div>
              <div className="claim-list">
                {withheld.map((c) => (
                  <div className="claim withheld" key={c.name}>
                    <span>{CLAIM_LABELS[c.name] ?? c.name}</span>
                    <span aria-label="hidden">••••••</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {request && step === 'consent' && (
        <div className="stack">
          <div>
            <h3>{request.terms.title}</h3>
            <p className="small muted">
              Notice {request.terms.version} · hash <Hash value={request.terms.hash} />
            </p>
          </div>
          <dl className="kv">
            {request.terms.sections.map((s) => (
              <div key={s.heading} style={{ display: 'contents' }}>
                <dt>{s.heading}</dt>
                <dd>{s.body}</dd>
              </div>
            ))}
          </dl>
          <div className="callout">
            You are sharing: <strong>{[...disclose].map((n) => CLAIM_LABELS[n] ?? n).join(', ')}</strong>.
          </div>
          <label className="check">
            <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
            <span>I have read this notice and consent to the processing described for this grant.</span>
          </label>
        </div>
      )}

      {step === 'result' && result && (
        <div className="stack">
          {result.ok ? (
            <div className="callout good">
              <strong>Eligibility verified. Your grant is active.</strong> The activation is recorded on DRUNIX
              {result.txId && (
                <>
                  {' '}
                  (<Hash value={result.txId} />)
                </>
              )}
              . Only a hash of your presentation was written to the ledger.
            </div>
          ) : (
            <div className="callout critical">
              <strong>Eligibility could not be verified.</strong> Your grant stays pending. If you think this is wrong, contact your institution's registrar.
            </div>
          )}
          {result.verification && <ChecksList checks={result.verification.checks} />}
        </div>
      )}
    </Modal>
  );
}
