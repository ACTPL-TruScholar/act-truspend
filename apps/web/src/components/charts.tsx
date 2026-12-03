import { type FocusEvent, type PointerEvent, type ReactNode, useState } from 'react';
import { formatInr } from '../format';

interface TipState {
  x: number;
  y: number;
  value: ReactNode;
  label: ReactNode;
}

/** One tooltip per chart. Marks show it on hover and on keyboard focus; values lead, labels follow. */
function useTooltip() {
  const [tip, setTip] = useState<TipState | null>(null);
  const bind = (value: ReactNode, label: ReactNode) => ({
    tabIndex: 0,
    onPointerMove: (e: PointerEvent) => setTip({ x: e.clientX, y: e.clientY, value, label }),
    onPointerLeave: () => setTip(null),
    onFocus: (e: FocusEvent<HTMLElement>) => {
      const r = e.currentTarget.getBoundingClientRect();
      setTip({ x: r.left + r.width / 2, y: r.top, value, label });
    },
    onBlur: () => setTip(null),
  });
  const node = tip && (
    <div className="tooltip" style={{ left: tip.x, top: tip.y }} role="tooltip">
      <strong>{tip.value}</strong>
      {tip.label}
    </div>
  );
  return { bind, node };
}

/**
 * Part-to-whole bar for a grant: utilised / on hold / available, in fixed categorical slots
 * 1–3. The legend always carries the values, so nothing depends on colour or hover.
 */
export function BalanceBar({ total, utilised, held, available }: { total: number; utilised: number; held: number; available: number }) {
  const { bind, node } = useTooltip();
  const parts = [
    { key: 'utilised', label: 'Utilised', value: utilised, color: 'var(--series-1)' },
    { key: 'held', label: 'On hold for approval', value: held, color: 'var(--series-2)' },
    { key: 'available', label: 'Available', value: available, color: 'var(--series-3)' },
  ];
  const visible = parts.filter((p) => p.value > 0);
  return (
    <div>
      <div className="balance-bar" role="img" aria-label={parts.map((p) => `${p.label} ${formatInr(p.value)}`).join(', ')}>
        {visible.length === 0 && <div className="seg" style={{ flex: 1, background: 'var(--line)' }} />}
        {visible.map((p) => (
          <div
            key={p.key}
            className="seg"
            style={{ flexGrow: p.value, flexBasis: 0, background: p.color }}
            aria-label={`${p.label}: ${formatInr(p.value)}`}
            {...bind(formatInr(p.value), `${p.label} · ${Math.round((p.value / Math.max(total, 1)) * 100)}% of ${formatInr(total)}`)}
          />
        ))}
      </div>
      <div className="legend">
        {parts.map((p) => (
          <span className="legend-item" key={p.key}>
            <span className="swatch" style={{ background: p.color }} />
            {p.label} <strong>{formatInr(p.value)}</strong>
          </span>
        ))}
      </div>
      {node}
    </div>
  );
}

/** Magnitude by category: one sequential hue, value at the bar tip, zero baseline. */
export function CategoryBars({ rows, unit = 'payment' }: { rows: { label: string; value: number; count: number }[]; unit?: 'payment' | 'grant' }) {
  const { bind, node } = useTooltip();
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <div className="hbars">
      {rows.map((r) => (
        <div className="hbar-row" key={r.label}>
          <span className="hbar-label" title={r.label}>
            {r.label}
          </span>
          <div className="hbar-track">
            <div
              className="hbar"
              style={{ width: `calc((100% - 90px) * ${r.value / max})` }}
              aria-label={`${r.label}: ${formatInr(r.value)} across ${r.count} ${unit}(s)`}
              {...bind(formatInr(r.value), `${r.label} · ${r.count} ${unit}${r.count === 1 ? '' : 's'}`)}
            />
            <span className="hbar-value">{formatInr(r.value)}</span>
          </div>
        </div>
      ))}
      {node}
    </div>
  );
}

/** AI risk meter: the fill carries severity; the track is a lighter step of the same ramp. */
export function RiskMeter({ score, level, approvalAt, flagAt }: { score: number; level: string; approvalAt: number; flagAt: number }) {
  const color = score >= flagAt ? 'var(--critical)' : score >= approvalAt ? 'var(--warning)' : 'var(--seq)';
  const icon = score >= flagAt ? '⚑' : score >= approvalAt ? '⏳' : '✓';
  return (
    <div>
      <div className="spread small">
        <span className="subtle">AI risk</span>
        <span>
          <span aria-hidden>{icon} </span>
          <strong>{score}</strong>
          <span className="muted">/100 · {level.toLowerCase()}</span>
        </span>
      </div>
      <div
        className="meter"
        style={{ background: 'var(--seq-track)', marginTop: 6 }}
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={score}
        aria-label={`AI risk score ${score} out of 100`}
      >
        <div style={{ width: `${Math.max(score, 2)}%`, background: color }} />
      </div>
      <div className="spread muted" style={{ fontSize: '0.72rem', marginTop: 4 }}>
        <span>0</span>
        <span>approval at {approvalAt}</span>
        <span>flag at {flagAt}</span>
        <span>100</span>
      </div>
    </div>
  );
}
