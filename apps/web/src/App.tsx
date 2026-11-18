import type { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { homeFor, useAuth } from './auth';
import { Spinner } from './components/ui';
import type { Role } from './types';
import { AuditHome } from './pages/audit/AuditHome';
import { InstitutionApp } from './pages/institution/InstitutionApp';
import { Login } from './pages/Login';
import { StudentHome } from './pages/student/StudentHome';

function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { user, ready } = useAuth();
  if (!ready) return <div className="empty"><Spinner /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={homeFor(user.role)} replace />;
  return <>{children}</>;
}

export function App() {
  const { user, ready } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/student/*" element={<RequireRole role="student"><StudentHome /></RequireRole>} />
      <Route path="/institution/*" element={<RequireRole role="institution_admin"><InstitutionApp /></RequireRole>} />
      <Route path="/audit/*" element={<RequireRole role="auditor"><AuditHome /></RequireRole>} />
      <Route path="*" element={!ready ? <div className="empty"><Spinner /></div> : <Navigate to={user ? homeFor(user.role) : '/login'} replace />} />
    </Routes>
  );
}
