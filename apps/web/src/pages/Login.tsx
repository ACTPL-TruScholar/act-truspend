import { type FormEvent, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { homeFor, useAuth } from '../auth';
import { LogoMark, Wordmark } from '../components/Brand';
import { ThemeToggle } from '../components/ThemeToggle';
import { ErrorNote, PasswordInput } from '../components/ui';

const PERSONAS = [
  { username: 'ananya', name: 'Ananya Rao', initials: 'AR', kind: 'student', role: 'Student · eligible, grant awaiting activation' },
  { username: 'kabir', name: 'Kabir Mehta', initials: 'KM', kind: 'student', role: 'Student · eligible, no grant yet' },
  { username: 'meera', name: 'Meera Iyer', initials: 'MI', kind: 'student', role: 'Student · not eligible for the grant' },
  { username: 'admin.dit', name: 'Grants Office, DIT', initials: 'GO', kind: 'institution', role: 'Institution · issues grants and approves payments' },
  { username: 'auditor', name: 'Demo Learning Foundation', initials: 'LF', kind: 'auditor', role: 'Sponsor · audits the shared ledger' },
];

const PERSONA_GROUPS = [
  { kind: 'student', label: 'Students' },
  { kind: 'institution', label: 'University' },
  { kind: 'auditor', label: 'Auditor' },
];

const PILLARS = [
  { title: 'Verified identity & eligibility', text: 'Aadhaar offline verification (OVSE) confirms the student; Verifiable Credentials prove eligibility while revealing only what the grant needs.' },
  { title: 'Programmable consent', text: 'Purposes, limits, validity and approval rules travel with every grant.' },
  { title: 'AI-Powered Risk Intelligence', text: 'Explainable, transaction-level risk signals route unusual payments to a person.' },
  { title: 'DRUNIX trust layer', text: 'Grants, consent and decisions are anchored on a shared, tamper-evident ledger.' },
];

export function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('ananya');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const signedIn = await login(username, password);
      navigate(homeFor(signedIn.role));
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-wrap">
      <section className="login-hero">
        {/* On a light chip, so the name looks exactly as it does in the sign-in card. */}
        <span className="login-brand-chip">
          <Wordmark size={40} />
        </span>
        <div>
          <h1>Verified identity. Intelligent consent. Purpose-bound payments.</h1>
          <p style={{ marginTop: 12 }}>
            A trust layer for institutional grants: verify who is eligible, define how the grant may be used, check every payment, explain each decision and keep a shared record on DRUNIX. Payments stay on UPI.
          </p>
        </div>
        <div className="pillars">
          {PILLARS.map((p) => (
            <div className="pillar" key={p.title}>
              <strong>{p.title}</strong>
              <span>{p.text}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="login-panel">
        <ThemeToggle />
        <form className="card login-card stack" onSubmit={submit}>
          <div className="login-card-head">
            <LogoMark size={54} />
            <div>
              <h2>
                <span className="login-title-lead">Sign in to</span> Tru<span className="brand-name-spend">Spend</span>
              </h2>
              <p className="small muted">Enter your student login, or choose a demo account below.</p>
            </div>
          </div>
          <div className="section-title" id="login-as">Login as</div>
          <div className="stack" style={{ gap: 8 }} role="radiogroup" aria-labelledby="login-as">
            {PERSONA_GROUPS.map((g) => (
              <div className="persona-group" key={g.kind} role="group" aria-labelledby={`login-as-${g.kind}`}>
                <div className="persona-group-label" id={`login-as-${g.kind}`}>
                  {g.label}
                </div>
                {PERSONAS.filter((p) => p.kind === g.kind).map((p) => (
                  <button
                    type="button"
                    key={p.username}
                    role="radio"
                    aria-checked={username === p.username}
                    className={`persona ${username === p.username ? 'selected' : ''}`}
                    onClick={() => setUsername(p.username)}
                  >
                    <span className={`avatar ${p.kind}`} aria-hidden>
                      {p.initials}
                    </span>
                    <span className="persona-text">
                      {p.name}
                      <small>{p.role}</small>
                    </span>
                    <code className="persona-user">{p.username}</code>
                  </button>
                ))}
              </div>
            ))}
          </div>
          <label className="field">
            <span>Username</span>
            <input className="input" name="username" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required maxLength={64} />
          </label>
          <label className="field">
            <span>Password</span>
            <PasswordInput autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <small>New students: use the password your institution provided. Demo accounts use the configured demo password.</small>
          </label>
          <ErrorNote error={error} />
          <button className="btn primary block" type="submit" disabled={busy || !password}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
          <p className="small muted">All people, institutions and merchants in this demo are synthetic.</p>
        </form>
      </section>
    </div>
  );
}
