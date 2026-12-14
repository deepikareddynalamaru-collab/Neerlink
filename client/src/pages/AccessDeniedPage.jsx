import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/layout/Navbar';

const ROLE_DASHBOARD_MAP = {
  CITIZEN: { path: '/citizen', label: 'Go to Citizen Dashboard' },
  SUPPLIER: { path: '/supplier', label: 'Go to Supplier Dashboard' },
  OFFICIAL: { path: '/official', label: 'Go to Official Dashboard' },
  ADMIN: { path: '/admin', label: 'Go to Admin Dashboard' },
};

export default function AccessDeniedPage({ requiredRoles = [] }) {
  const { user } = useAuth();
  const home = ROLE_DASHBOARD_MAP[user?.role] || { path: '/', label: 'Back to Home' };

  return (
    <div className="min-h-screen bg-[#F6FAFC] dark:bg-slate-950">
      <Navbar />
      <main className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <h1 className="font-heading text-2xl font-bold text-slate-900 dark:text-white">
          Access Denied (403)
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          You are signed in as <strong>{user?.role || 'Guest'}</strong>. This page is restricted to{' '}
          <strong>{requiredRoles.join(' / ')}</strong> accounts only.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to={home.path}
            className="rounded-xl bg-[#0B3C5D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#092f4a] dark:bg-[#1FB6C1] dark:text-slate-950"
          >
            {home.label}
          </Link>
          <Link
            to="/"
            className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Home
          </Link>
        </div>
      </main>
    </div>
  );
}
