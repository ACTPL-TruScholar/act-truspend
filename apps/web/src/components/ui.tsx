import { type InputHTMLAttributes, type ReactNode, useEffect, useRef, useState } from 'react';
import type { DecisionOutcome, GrantStatus, TransactionStatus } from '../types';

type Tone = 'good' | 'warning' | 'serious' | 'critical' | 'info' | 'neutral';

/** Status is never colour alone: every badge carries an icon and a text label. */
export function Badge({ tone, icon, children, large }: { tone: Tone; icon?: string; children: ReactNode; large?: boolean }) {
  return (
    <span className={`badge ${tone === 'neutral' ? '' : tone} ${large ? 'large' : ''}`}>
      {icon ? <span className="badge-icon" aria-hidden>{icon}</span> : <span className="dot" aria-hidden />}
      {children}
    </span>
  );
}

const DECISION: Record<DecisionOutcome, { tone: Tone; icon: string; label: string }> = {
  APPROVED: { tone: 'good', icon: '✓', label: 'Approved' },
  APPROVAL_REQUIRED: { tone: 'warning', icon: '⏳', label: 'Approval required' },
  FLAGGED: { tone: 'serious', icon: '⚑', label: 'Flagged' },
  REJECTED: { tone: 'critical', icon: '✕', label: 'Rejected' },
};

export function DecisionBadge({ outcome, large }: { outcome: DecisionOutcome; large?: boolean }) {
  const d = DECISION[outcome];
  return (
    <Badge tone={d.tone} icon={d.icon} large={large}>
      {d.label}
    </Badge>
  );
}

const TXN: Record<TransactionStatus, { tone: Tone; icon: string; label: string }> = {
  COMPLETED: { tone: 'good', icon: '✓', label: 'Paid' },
  PROCESSING: { tone: 'info', icon: '…', label: 'Processing' },
  PENDING_REVIEW: { tone: 'warning', icon: '⏳', label: 'Awaiting approval' },
  REJECTED: { tone: 'critical', icon: '✕', label: 'Not paid' },
  PAYMENT_FAILED: { tone: 'critical', icon: '!', label: 'Payment failed' },
};

export function TxnStatusBadge({ status }: { status: TransactionStatus }) {
  const t = TXN[status];
  return (
    <Badge tone={t.tone} icon={t.icon}>
      {t.label}
    </Badge>
  );
}

const GRANT: Record<GrantStatus, { tone: Tone; icon: string; label: string }> = {
  PENDING_ELIGIBILITY: { tone: 'warning', icon: '⏳', label: 'Awaiting eligibility' },
  ACTIVE: { tone: 'good', icon: '✓', label: 'Active' },
  SUSPENDED: { tone: 'serious', icon: '❚❚', label: 'Suspended' },
  CLOSED: { tone: 'neutral', icon: '■', label: 'Closed' },
  EXPIRED: { tone: 'neutral', icon: '⌛', label: 'Expired' },
};

export function GrantStatusBadge({ status }: { status: GrantStatus }) {
  const g = GRANT[status];
  return (
    <Badge tone={g.tone} icon={g.icon}>
      {g.label}
    </Badge>
  );
}

export function Card({ title, subtitle, actions, children, className }: { title?: ReactNode; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className ?? ''}`}>
      {(title || actions) && (
        <div className="card-header">
          <div>
            {title && <h2>{title}</h2>}
            {subtitle && <p>{subtitle}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

export function Modal({ title, onClose, children, footer, wide, className }: { title: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    ref.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''} ${className ?? ''}`} role="dialog" aria-modal="true" tabIndex={-1} ref={ref}>
        <div className="modal-header">
          <h2>{title}</h2>
          <button className="btn ghost small" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

export const Spinner = () => <span className="spinner" role="status" aria-label="Loading" />;

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function Hash({ value, length = 10, label }: { value: string | null | undefined; length?: number; label?: string }) {
  if (!value) return <span className="muted">—</span>;
  return (
    <span className="hash" title={value} aria-label={label ? `${label}: ${value}` : value}>
      {value.slice(0, length)}…
    </span>
  );
}

const FIELD_LABELS: Record<string, string> = {
  amountPaise: 'Amount',
  merchantVpa: 'UPI ID',
  programName: 'Grant name',
  note: 'Note',
  reason: 'Reason',
};

/** Shows an API error, including per-field validation messages when the API returns them. */
export function ErrorNote({ error }: { error: { message: string; details?: unknown } | null | undefined }) {
  if (!error) return null;
  const fields = Array.isArray(error.details) ? (error.details as { path: string; message: string }[]) : [];
  return (
    <div className="callout critical" role="alert">
      {fields.length ? 'Please check the highlighted values:' : error.message}
      {fields.length > 0 && (
        <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
          {fields.map((f) => (
            <li key={f.path}>
              {FIELD_LABELS[f.path] ?? f.path}: {f.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** A password box with an eye button that shows or hides what was typed. */
export function PasswordInput({ className, ...props }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [visible, setVisible] = useState(false);
  return (
    <span className="password-input">
      <input {...props} className={className ?? 'input'} type={visible ? 'text' : 'password'} />
      <button
        type="button"
        className="password-toggle"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        title={visible ? 'Hide password' : 'Show password'}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
          {visible && <path d="M3 3l18 18" />}
        </svg>
      </button>
    </span>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function ChecksList({ checks }: { checks: { id: string; label: string; passed: boolean; detail: string }[] }) {
  return (
    <ul className="reasons">
      {checks.map((c) => (
        <li key={c.id}>
          <span className={`reason-icon ${c.passed ? 'PASS' : 'REJECT'}`} aria-label={c.passed ? 'Passed' : 'Failed'}>
            {c.passed ? '✓' : '✕'}
          </span>
          <span>
            <strong>{c.label}</strong> <span className="subtle">— {c.detail}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
