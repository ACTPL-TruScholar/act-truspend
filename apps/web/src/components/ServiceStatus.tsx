import { useEffect } from 'react';
import { useResource } from '../api';
import type { Health } from '../types';

const REFRESH_MS = 30_000;

/** Live status of the services a payment depends on, from GET /api/health. */
export function ServiceStatus() {
  const { data, error, reload } = useResource<Health>('/health');

  useEffect(() => {
    const timer = setInterval(() => void reload(), REFRESH_MS);
    return () => clearInterval(timer);
  }, [reload]);

  const services = data
    ? [
        { name: data.ledger.mode === 'fabric' ? 'DRUNIX network' : 'DRUNIX (local simulator)', detail: data.ledger.network, up: data.ledger.reachable },
        { name: 'Database', detail: 'MongoDB', up: data.database.reachable },
        // AI-Powered Risk Intelligence being down does not stop payments: they go to a person for approval.
        { name: 'AI-Powered Risk Intelligence', detail: data.guardianAi.modelVersion ?? 'risk model', up: data.guardianAi.reachable, optional: true },
        { name: 'UPI rail', detail: data.paymentRail, up: true },
      ]
    : [];
  const down = services.filter((s) => !s.up);
  const tone = error ? 'critical' : !data ? '' : down.some((s) => !s.optional) ? 'critical' : down.length ? 'warning' : 'good';
  const label = error ? 'API unreachable' : !data ? 'Checking…' : down.length ? `${down.length} service${down.length > 1 ? 's' : ''} down` : 'All systems up';

  return (
    <details className="service-status">
      <summary className={`badge ${tone}`} aria-label={`Service status: ${label}`} title={label}>
        <span className="dot" aria-hidden />
        <span className="status-label">{label}</span>
      </summary>
      <div className="service-status-panel" role="status">
        {error && <p className="small">The TruSpend API is not responding. Is it running?</p>}
        {services.map((s) => (
          <div key={s.name} className="service-row">
            <span className={`badge ${s.up ? 'good' : s.optional ? 'warning' : 'critical'}`}>
              <span className="badge-icon" aria-hidden>{s.up ? '✓' : '✕'}</span>
              {s.up ? 'Up' : 'Down'}
            </span>
            <span>
              <strong>{s.name}</strong>
              <span className="cell-sub">{s.detail}</span>
            </span>
          </div>
        ))}
        {data?.guardianAi.reachable === false && <p className="small muted">Without AI-Powered Risk Intelligence, payments go to the institution for approval.</p>}
      </div>
    </details>
  );
}
