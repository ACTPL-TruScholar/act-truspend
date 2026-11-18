import { Layout } from '../../components/Layout';
import { AuditView } from './AuditView';

/** Sponsor/auditor home: the ledger view, with no access to student identities. */
export function AuditHome() {
  return (
    <Layout nav={[{ to: '/audit', label: 'DRUNIX ledger', end: true }]}>
      <div className="callout info" style={{ marginBottom: 16 }}>
        You are viewing pseudonymous ledger data and programme totals. Student identities are never recorded on DRUNIX and are not visible to sponsors.
      </div>
      <AuditView />
    </Layout>
  );
}
