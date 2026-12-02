import type { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { LogoMark, Wordmark } from './Brand';
import { ServiceStatus } from './ServiceStatus';
import { ThemeToggle } from './ThemeToggle';

const ROLE_LABEL = { student: 'Student', institution_admin: 'Grants office', auditor: 'Sponsor auditor' } as const;

export function Layout({ nav, children }: { nav: { to: string; label: ReactNode; end?: boolean }[]; children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="/" aria-label="TruSpend home">
            <Wordmark size={32} suffix="on DRUNIX" />
          </a>
          <nav className="nav" aria-label="Main">
            {nav.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? 'active' : '')}>
                {n.label}
              </NavLink>
            ))}
          </nav>
          <ServiceStatus />
          <ThemeToggle />
          {user && (
            <div className="user-menu">
              <div className="who">
                {user.displayName}
                <small>{user.organisation ?? ROLE_LABEL[user.role]}</small>
              </div>
              <button
                className="btn small"
                onClick={async () => {
                  await logout();
                  navigate('/login');
                }}
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      </header>
      <main className="page">{children}</main>
      <footer className="synthetic-note">
        <LogoMark size={22} />
        <span>
          <strong>Tru<span className="brand-name-spend">Spend</span></strong> · Prototype for the DRUNIX Hackathon 2026 · synthetic data only · payments run on a simulated UPI rail
        </span>
      </footer>
    </>
  );
}
