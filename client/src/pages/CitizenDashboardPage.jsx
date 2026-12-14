import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, Clock, Droplets, Search, Truck } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/layout/Navbar';
import OrderTimeline from '../components/orders/OrderTimeline';
import { PriceBadge, StatusChip } from '../components/ui/Badges';
import { EmptyState, ErrorState, SkeletonCard } from '../components/ui/States';

export default function CitizenDashboardPage() {
  const { user } = useAuth();

  const { data: orders = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['citizen-dashboard-orders'],
    queryFn: async () => (await api.get('/orders/mine?limit=10')).data.data || [],
  });

  const activeOrders = orders.filter((o) =>
    ['REQUESTED', 'ACCEPTED', 'ON_THE_WAY', 'DELIVERED'].includes(o.status)
  );
  const completedOrders = orders.filter((o) => o.status === 'COMPLETED');

  return (
    <div className="min-h-screen bg-[#F6FAFC] dark:bg-slate-950">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Welcome Header */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#0B3C5D] to-[#1FB6C1] p-6 text-white shadow-sm">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-xs font-semibold">
              <Droplets className="h-3.5 w-3.5" />
              Citizen Dashboard
            </span>
            <h1 className="mt-2 font-heading text-2xl font-bold">
              Welcome, {user?.name?.split(' ')[0]}
            </h1>
            <p className="mt-1 text-sm text-sky-100">
              Book BWSSB-verified water tankers, track live deliveries, and report overcharging.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/search"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#0B3C5D] shadow-sm hover:bg-sky-50"
            >
              <Search className="h-4 w-4" />
              Find & Book Tanker
            </Link>
            <Link
              to="/orders"
              className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20"
            >
              All Orders
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="mb-8 grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-slate-500">Total Bookings</span>
              <Truck className="h-4 w-4 text-[#1FB6C1]" />
            </div>
            <p className="mt-2 font-heading text-2xl font-extrabold text-[#0B3C5D] dark:text-white">
              {orders.length}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-slate-500">Active Deliveries</span>
              <Clock className="h-4 w-4 text-amber-500" />
            </div>
            <p className="mt-2 font-heading text-2xl font-extrabold text-amber-600 dark:text-amber-400">
              {activeOrders.length}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-slate-500">Completed</span>
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            </div>
            <p className="mt-2 font-heading text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
              {completedOrders.length}
            </p>
          </div>
        </div>

        {/* Recent Bookings */}
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-heading text-lg font-bold text-slate-900 dark:text-white">
            Recent Tanker Bookings
          </h2>
          <Link
            to="/orders"
            className="text-sm font-semibold text-[#0B3C5D] hover:underline dark:text-[#1FB6C1]"
          >
            Manage orders, rate & complain →
          </Link>
        </div>

        {isLoading ? (
          <SkeletonCard count={2} />
        ) : isError ? (
          <ErrorState message="Could not load your bookings." onRetry={refetch} />
        ) : orders.length === 0 ? (
          <EmptyState
            title="No bookings yet"
            description="Compare verified Bangalore tanker suppliers and lock your booking price in under 2 minutes."
            action={
              <Link
                to="/search"
                className="rounded-xl bg-[#0B3C5D] px-5 py-2.5 text-sm font-semibold text-white"
              >
                Search Verified Tankers
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            {orders.slice(0, 4).map((order) => (
              <div
                key={order._id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-heading font-bold text-[#0B3C5D] dark:text-[#1FB6C1]">
                        {order.orderCode}
                      </span>
                      <StatusChip status={order.status} />
                      <PriceBadge badge={order.priceBadgeAtBooking} maxCap={order.zoneCapAtBooking} />
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                      {order.supplier?.businessName} • {order.capacityLitres.toLocaleString()}L • ₹
                      {order.lockedPrice.toLocaleString()}
                    </p>
                    <p className="text-xs text-slate-500">
                      {order.zone?.name} • {order.slotDate} ({order.slotTime})
                    </p>
                  </div>
                  <Link
                    to="/orders"
                    className="rounded-xl border border-slate-300 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    Order Actions
                  </Link>
                </div>
                <OrderTimeline status={order.status} statusHistory={order.statusHistory} />
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
