import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { AlertCircle, Droplets, Eye, EyeOff, Truck, User } from 'lucide-react';
import { API_BASE_URL } from '../api/client';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/layout/Navbar';

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: { name: '', email: '', phone: '', password: '', role: 'CITIZEN' },
  });

  const selectedRole = watch('role');

  const onSubmit = async (values) => {
    setSubmitting(true);
    setServerError('');
    try {
      const payload = {
        ...values,
        phone: values.phone ? values.phone.replace(/[\s()-]+/g, '') : '',
      };
      const user = await registerUser(payload);
      toast.success('Account created successfully!');
      navigate(user.role === 'SUPPLIER' ? '/supplier' : '/citizen');
    } catch (err) {
      const message = !err.response
        ? `Unable to reach the backend API (${API_BASE_URL}). Please wait a moment for the server to wake up or check CORS configuration.`
        : err.response?.data?.message ||
          (typeof err.response?.data === 'string' && err.response.data.trim()) ||
          `Registration failed (HTTP ${err.response.status}). Please check your inputs and try again.`;
      setServerError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6FAFC] dark:bg-slate-950">
      <Navbar />
      <div className="mx-auto max-w-lg px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B3C5D] text-white">
              <Droplets className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-heading text-2xl font-bold text-slate-900 dark:text-white">
                Create NeerLink Account
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Join as a Bangalore resident or water tanker supplier
              </p>
            </div>
          </div>

          {serverError && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
                I am registering as
              </label>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { value: 'CITIZEN', label: 'Resident / RWA', icon: User },
                  { value: 'SUPPLIER', label: 'Tanker Supplier', icon: Truck },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = selectedRole === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setValue('role', opt.value)}
                      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-all ${
                        active
                          ? 'border-[#0B3C5D] bg-[#EAF6FB] text-[#0B3C5D] dark:border-[#1FB6C1] dark:bg-cyan-950/60 dark:text-[#1FB6C1]'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {selectedRole === 'SUPPLIER' && (
                <p className="mt-2 rounded-lg bg-[#EAF6FB]/70 px-3 py-2 text-xs text-[#0B3C5D] dark:bg-slate-800 dark:text-cyan-300">
                  After account creation, you will complete business, vehicle, service zone, and document verification in the Supplier Portal.
                </p>
              )}
            </div>

            <div>
              <label htmlFor="reg-name" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                {...register('name', {
                  required: 'Name is required',
                  minLength: { value: 2, message: 'Name must be at least 2 characters' },
                })}
                placeholder="Aarav Sharma"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-[#1FB6C1] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              {errors.name && <p className="mt-1 text-xs text-rose-600">{errors.name.message}</p>}
            </div>

            <div>
              <label htmlFor="reg-email" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Email Address
              </label>
              <input
                id="reg-email"
                type="email"
                {...register('email', { required: 'Email is required' })}
                placeholder="name@example.com"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-[#1FB6C1] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
            </div>

            <div>
              <label htmlFor="reg-phone" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Phone Number
              </label>
              <input
                id="reg-phone"
                type="tel"
                {...register('phone', {
                  validate: (val) => {
                    if (!val || !val.trim()) return true;
                    const cleaned = val.replace(/[\s()-]+/g, '');
                    return /^\+?\d{10,15}$/.test(cleaned) || 'Enter a valid 10 to 15 digit phone number';
                  },
                })}
                placeholder="9880123456"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm focus:border-[#1FB6C1] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              {errors.phone && <p className="mt-1 text-xs text-rose-600">{errors.phone.message}</p>}
            </div>

            <div>
              <label htmlFor="reg-pwd" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
                Password
              </label>
              <div className="relative">
                <input
                  id="reg-pwd"
                  type={showPwd ? 'text' : 'password'}
                  {...register('password', {
                    required: 'Password is required',
                    minLength: { value: 8, message: 'Minimum 8 characters' },
                  })}
                  placeholder="Minimum 8 characters"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-4 pr-10 text-sm focus:border-[#1FB6C1] focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-white"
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
              className="w-full rounded-xl bg-[#0B3C5D] py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#092f4a] disabled:opacity-60 dark:bg-[#1FB6C1] dark:text-slate-950"
            >
              {submitting ? 'Creating account...' : 'Create Account'}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-600 dark:text-slate-400">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-[#0B3C5D] hover:underline dark:text-[#1FB6C1]">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
