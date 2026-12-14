import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  Droplets,
  LogOut,
  Menu,
  Moon,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  const { data: notifData } = useQuery({
    queryKey: ['notifications-badge'],
    queryFn: async () => {
      const res = await api.get('/notifications?limit=5');
      return res.data.data;
    },
    enabled: isAuthenticated,
    refetchInterval: 30000,
  });

  const unreadCount = notifData?.unreadCount || 0;

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const roleHomePath =
    user?.role === 'SUPPLIER'
      ? '/supplier'
      : user?.role === 'OFFICIAL'
      ? '/official'
      : user?.role === 'ADMIN'
      ? '/admin'
      : '/citizen';

  const navLinkCls = ({ isActive }) =>
    `rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-[#EAF6FB] text-[#0B3C5D] dark:bg-slate-800 dark:text-[#1FB6C1]'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0B3C5D] to-[#1FB6C1] text-white shadow-sm">
            <Droplets className="h-5 w-5" />
          </div>
          <div>
            <span className="font-heading text-lg font-bold tracking-tight text-[#0B3C5D] dark:text-white">
              NeerLink
            </span>
            <span className="ml-2 hidden rounded-md bg-[#EAF6FB] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#0B3C5D] sm:inline-block dark:bg-cyan-950 dark:text-cyan-300">
              Bengaluru
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          <NavLink to="/search" className={navLinkCls}>
            Find Tankers
          </NavLink>
          {isAuthenticated && user?.role === 'CITIZEN' && (
            <>
              <NavLink to="/citizen" className={navLinkCls}>
                Dashboard
              </NavLink>
              <NavLink to="/orders" className={navLinkCls}>
                My Orders
              </NavLink>
            </>
          )}
          {isAuthenticated && user?.role !== 'CITIZEN' && (
            <NavLink to={roleHomePath} className={navLinkCls}>
              {user.role.charAt(0) + user.role.slice(1).toLowerCase()} Console
            </NavLink>
          )}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle dark mode"
            className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>

          {isAuthenticated ? (
            <>
              <Link
                to="/notifications"
                aria-label="Notifications"
                className="relative rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </Link>

              <Link
                to="/profile"
                className="hidden items-center gap-2 rounded-xl border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:flex dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <UserIcon className="h-4 w-4 text-[#1FB6C1]" />
                <span className="max-w-[120px] truncate">{user.name.split(' ')[0]}</span>
                <span className="rounded bg-[#EAF6FB] px-1.5 py-0.5 text-[10px] font-bold text-[#0B3C5D] dark:bg-slate-800 dark:text-cyan-300">
                  {user.role}
                </span>
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                className="hidden rounded-xl p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600 sm:inline-flex dark:hover:bg-rose-950/40"
              >
                <LogOut className="h-5 w-5" />
              </button>
            </>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                to="/login"
                className="rounded-xl px-4 py-2 text-sm font-semibold text-[#0B3C5D] hover:bg-[#EAF6FB] dark:text-cyan-300 dark:hover:bg-slate-800"
              >
                Log in
              </Link>
              <Link
                to="/register"
                className="rounded-xl bg-[#0B3C5D] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#092f4a] dark:bg-[#1FB6C1] dark:text-slate-950"
              >
                Get Started
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 md:hidden dark:text-slate-300"
            aria-label="Toggle navigation menu"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-1">
            <NavLink to="/search" onClick={() => setMenuOpen(false)} className={navLinkCls}>
              Find Tankers
            </NavLink>
            {isAuthenticated && user?.role === 'CITIZEN' && (
              <>
                <NavLink to="/citizen" onClick={() => setMenuOpen(false)} className={navLinkCls}>
                  Dashboard
                </NavLink>
                <NavLink to="/orders" onClick={() => setMenuOpen(false)} className={navLinkCls}>
                  My Orders
                </NavLink>
              </>
            )}
            {isAuthenticated && user?.role !== 'CITIZEN' && (
              <NavLink to={roleHomePath} onClick={() => setMenuOpen(false)} className={navLinkCls}>
                {user.role} Console
              </NavLink>
            )}
            {isAuthenticated ? (
              <>
                <NavLink to="/profile" onClick={() => setMenuOpen(false)} className={navLinkCls}>
                  Profile
                </NavLink>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    handleLogout();
                  }}
                  className="rounded-xl px-3 py-2 text-left text-sm font-medium text-rose-600 hover:bg-rose-50"
                >
                  Log Out
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" onClick={() => setMenuOpen(false)} className={navLinkCls}>
                  Log in
                </NavLink>
                <NavLink to="/register" onClick={() => setMenuOpen(false)} className={navLinkCls}>
                  Register
                </NavLink>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
