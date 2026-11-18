import { createContext, useContext } from 'react';
import { Route, Routes } from 'react-router-dom';
import { useResource } from '../../api';
import { Layout } from '../../components/Layout';
import { ErrorNote, Spinner } from '../../components/ui';
import type { Meta, Transaction } from '../../types';
import { AuditView } from '../audit/AuditView';
import { Approvals } from './Approvals';
import { GrantDetail } from './GrantDetail';
import { Grants } from './Grants';
import { Overview } from './Overview';
import { Payments } from './Payments';
import { Students } from './Students';

interface InstitutionContext {
  meta: Meta;
  pendingCount: number;
  refreshPending: () => void;
}

const Ctx = createContext<InstitutionContext | null>(null);
export const useInstitution = () => useContext(Ctx)!;

export function InstitutionApp() {
  const meta = useResource<Meta>('/meta');
  const reviews = useResource<{ reviews: Transaction[] }>('/institution/reviews');
  const pending = reviews.data?.reviews.length ?? 0;

  const nav = [
    { to: '/institution', label: 'Overview', end: true },
    { to: '/institution/grants', label: 'Grants' },
    { to: '/institution/payments', label: 'Payments' },
    {
      to: '/institution/approvals',
      label: (
        <>
          Approvals {pending > 0 && <span className="count-pill" aria-label={`${pending} awaiting`}>{pending}</span>}
        </>
      ),
    },
    { to: '/institution/students', label: 'Students' },
    { to: '/institution/ledger', label: 'DRUNIX ledger' },
  ];

  return (
    <Layout nav={nav}>
      <ErrorNote error={meta.error} />
      {!meta.data ? (
        !meta.error && <div className="empty"><Spinner /></div>
      ) : (
        <Ctx.Provider value={{ meta: meta.data, pendingCount: pending, refreshPending: () => void reviews.reload() }}>
          <Routes>
            <Route index element={<Overview />} />
            <Route path="grants" element={<Grants />} />
            <Route path="grants/:grantId" element={<GrantDetail />} />
            <Route path="payments" element={<Payments />} />
            <Route path="approvals" element={<Approvals />} />
            <Route path="students" element={<Students />} />
            <Route path="ledger" element={<AuditView />} />
          </Routes>
        </Ctx.Provider>
      )}
    </Layout>
  );
}
