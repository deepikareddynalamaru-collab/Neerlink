import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { AlertCircle, CheckCircle2, Droplets, Eye, EyeOff, Lock, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { API_BASE_URL } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/layout/Navbar';

const ROLE_CARDS = [
  {
    role: 'CITIZEN',
    label: 'Citizen',
    email: 'citizen@neerlink.in',
    desc: 'Search, book, rate & complain',
  },
  {
    role: 'SUPPLIER',
    label: 'Supplier',
    email: 'supplier@neerlink.in',
    desc: 'Manage tankers, orders & lab reports',
  },
  {
    role: 'OFFICIAL',
    label: 'Official',
    email: 'official@neerlink.in',
    desc: 'Map, verify, price caps & complaints',
  },
  {
    role: 'ADMIN',
    label: 'Admin',
    email: 'admin@neerlink.in',
    desc: 'Users, zones & audit logs',
  },
];

const VALID_ROLES = ROLE_CARDS.map((r) => r.role);

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const emailInputRef = useRef(null);

  const initialRoleParam = searchParams.get('role')?.toUpperCase();
  const [selectedRole, setSelectedRole] = useState(
    VALID_ROLES.includes(initialRoleParam) ? initialRoleParam : 'CITIZEN'
  );
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    const paramRole = searchParams.get('role')?.toUpperCase();
    if (paramRole && VALID_ROLES.includes(paramRole)) {
      setSelectedRole(paramRole);
    }
  }, [searchParams]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: { email: '', password: '' },
  });

  const redirectByRole = (role) => {
    if (role === 'SUPPLIER') navigate('/supplier');
    else if (role === 'OFFICIAL') navigate('/official');
    else if (role === 'ADMIN') navigate('/admin');
    else navigate('/citizen');
  };

  const handleSelectRoleCard = (role) => {
    setSelectedRole(role);
    setAuthError('');
    setSearchParams({ role });
    if (emailInputRef.current) {
      emailInputRef.current.focus();
    }
  };

  const onSubmit = async (values) => {
    setSubmitting(true);
    setAuthError('');
    try {
      const user = await login(values.email, values.password, selectedRole);
      toast.success(`Welcome back, ${user.name.split(' ')[0]}!`);
      redirectByRole(user.role);
    } catch (err) {
      const message = !err.response
        ? `Unable to reach the backend API (${API_BASE_URL}). Please wait a moment for the server to wake up or check CORS configuration.`
        : err.response?.data?.message || err.message || 'Login failed';
      setAuthError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const selectedMeta = ROLE_CARDS.find((r) => r.role === selectedRole) || ROLE_CARDS[0];
  const emailField = register('email', { required: 'Email is required' });

  return (
    <div className="min-h-screen bg-[#F6FAFC] dark:bg-slate-950">
      <Navbar />
      <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-12 sm:px-6 lg:flex-row lg:items-start">
        {/* Login Card */}
        <div className="flex-1 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B3C5D] text-white">
              <Droplets className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-heading text-2xl font-bold text-slate-900 dark:text-white">
                Sign in to NeerLink
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Enter your verified email and password for your selected role
              </p>
            </div>
          </div>

          {/* Selected Role Indicator */}
          <div
            data-testid="selected-role-indicator"
            className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#1FB6C1]/40 bg-[#EAF6FB] px-4 py-2.5 dark:border-cyan-800 dark:bg-cyan-950/40"
          >
            <div className="flex items-center gap-2 text-sm">
              <ShieldCheck className="h-4 w-4 text-[#0B3C5D] dark:text-[#1FB6C1]" />
              <span className="text-slate-600 dark:text-slate-300">Selected Role:</span>
              <span className="font-heading font-bold text-[#0B3C5D] dark:text-cyan-300">
                {selectedMeta.label}
              </span>
            </div>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Manual sign-in required
            </span>
          </div>

          {authError && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Email address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  {...emailField}
                  ref={(el) => {
                    emailField.ref(el);
                    emailInputRef.current = el;
                  }}
                  placeholder={`Enter ${selectedMeta.label.toLowerCase()} email`}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm focus:border-[#1FB6C1] focus:outline-none focus:ring-2 focus:ring-[#1FB6C1]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="password"
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="current-password"
                  {...register('password', { required: 'Password is required' })}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-sm focus:border-[#1FB6C1] focus:outline-none focus:ring-2 focus:ring-[#1FB6C1]/20 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((s) => !s)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  aria-label="Toggle password visibility"
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#0B3C5D] py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#092f4a] disabled:opacity-60 dark:bg-[#1FB6C1] dark:text-slate-950"
            >
              {submitting ? 'Verifying credentials...' : `Sign In as ${selectedMeta.label}`}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-600 dark:text-slate-400">
            New to NeerLink?{' '}
            <Link to="/register" className="font-semibold text-[#0B3C5D] hover:underline dark:text-[#1FB6C1]">
              Create an account
            </Link>
          </p>
        </div>

        {/* Role Selection & Demo Reference */}
        <div className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:w-96 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#1FB6C1]" />
            <h2 className="font-heading text-base font-bold text-slate-900 dark:text-white">
              Select Role & Demo Accounts
            </h2>
          </div>
          <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
            Choose a role below, then manually enter its email and password (demo password:{' '}
            <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800">Demo@123</code>) to
            sign in.
          </p>
          <div className="space-y-2.5">
            {ROLE_CARDS.map((acc) => {
              const isSelected = selectedRole === acc.role;
              return (
                <button
                  key={acc.role}
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSelectRoleCard(acc.role)}
                  className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left transition-all disabled:opacity-60 ${
                    isSelected
                      ? 'border-[#0B3C5D] bg-[#EAF6FB] ring-2 ring-[#1FB6C1]/30 dark:border-[#1FB6C1] dark:bg-cyan-950/50'
                      : 'border-slate-200 bg-[#EAF6FB]/50 hover:border-[#1FB6C1] hover:bg-[#EAF6FB] dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-[#1FB6C1]'
                  }`}
                >
                  <div>
                    <p className="flex items-center gap-1.5 text-sm font-bold text-[#0B3C5D] dark:text-white">
                      {isSelected && <CheckCircle2 className="h-4 w-4 text-[#1FB6C1]" />}
                      Try as {acc.label}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{acc.desc}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                      {acc.email}
                    </p>
                  </div>
                  <span
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold shadow-xs ${
                      isSelected
                        ? 'bg-[#0B3C5D] text-white dark:bg-[#1FB6C1] dark:text-slate-950'
                        : 'bg-white text-[#0B3C5D] dark:bg-slate-700 dark:text-cyan-300'
                    }`}
                  >
                    {isSelected ? 'Selected' : 'Launch'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
