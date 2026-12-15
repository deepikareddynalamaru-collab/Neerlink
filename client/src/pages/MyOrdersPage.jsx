import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { AlertTriangle, CheckCircle2, CreditCard, Star, Truck } from 'lucide-react';
import api from '../api/client';
import Navbar from '../components/layout/Navbar';
import OrderTimeline from '../components/orders/OrderTimeline';
import { PriceBadge, StatusChip } from '../components/ui/Badges';
import Modal from '../components/ui/Modal';
import { EmptyState, ErrorState, SkeletonCard } from '../components/ui/States';

export default function MyOrdersPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [rateOrder, setRateOrder] = useState(null);
  const [complaintOrder, setComplaintOrder] = useState(null);

  const [ratings, setRatings] = useState({
    serviceRating: 5,
    timeRating: 5,
    qualityRating: 5,
    comment: '',
  });
  const [complaintForm, setComplaintForm] = useState({
    category: 'OVERCHARGED',
    description: '',
  });

  const {
    data: orders = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['my-orders', statusFilter],
    queryFn: async () => {
      const res = await api.get(`/orders/mine?status=${statusFilter}&limit=50`);
      return res.data.data || [];
    },
    refetchInterval: 20000,
  });

  const cancelMutation = useMutation({
    mutationFn: (id) => api.patch(`/orders/${id}/cancel`),
    onSuccess: () => {
      toast.success('Order cancelled');
      queryClient.invalidateQueries({ queryKey: ['my-orders'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Could not cancel order'),
  });

  const payMutation = useMutation({
    mutationFn: (id) => api.patch(`/orders/${id}/pay`),
    onSuccess: () => {
      toast.success('Marked as Paid (Pay on Delivery) & Order Completed');
      queryClient.invalidateQueries({ queryKey: ['my-orders'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Payment update failed'),
  });

  const reviewMutation = useMutation({
    mutationFn: (payload) => api.post('/reviews', payload),
    onSuccess: () => {
      toast.success('Thank you! Your ratings were saved.');
      setRateOrder(null);
      queryClient.invalidateQueries({ queryKey: ['my-orders'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to submit rating'),
  });

  const complaintMutation = useMutation({
    mutationFn: (payload) => api.post('/complaints', payload),
    onSuccess: () => {
      toast.success('Complaint submitted to BWSSB oversight desk');
      setComplaintOrder(null);
      setComplaintForm({ category: 'OVERCHARGED', description: '' });
      queryClient.invalidateQueries({ queryKey: ['my-orders'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to submit complaint'),
  });

  return (
    <div className="min-h-screen bg-[#F6FAFC] dark:bg-slate-950">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl font-bold text-slate-900 dark:text-white">
              My Tanker Bookings
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Track live tanker status, pay on delivery, rate water quality, or report issues.
            </p>
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <option value="ALL">All Statuses</option>
            <option value="REQUESTED">Requested</option>
            <option value="ACCEPTED">Accepted</option>
            <option value="ON_THE_WAY">On the Way</option>
            <option value="DELIVERED">Delivered</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="EXPIRED">Expired</option>
          </select>
        </div>

        {isLoading ? (
          <SkeletonCard count={3} />
        ) : isError ? (
          <ErrorState message="Could not load your orders." onRetry={refetch} />
        ) : orders.length === 0 ? (
          <EmptyState
            title="No tanker orders yet"
            description="Search verified Bangalore suppliers and book a tanker in under 2 minutes."
            action={
              <Link
                to="/search"
                className="rounded-xl bg-[#0B3C5D] px-5 py-2.5 text-sm font-semibold text-white"
              >
                Find Water Tankers
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <div
                key={order._id}
                data-testid={'order-' + order._id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-heading text-base font-bold text-[#0B3C5D] dark:text-[#1FB6C1]">
                        {order.orderCode}
                      </span>
                      <StatusChip status={order.status} />
                      <StatusChip status={order.paymentStatus} />
                      <PriceBadge
                        badge={order.priceBadgeAtBooking}
                        maxCap={order.zoneCapAtBooking}
                      />
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                      {order.supplier?.businessName} • {order.capacityLitres.toLocaleString()}L Tanker
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {order.zone?.name} • {order.address} • Slot: {order.slotDate} ({order.slotTime})
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Locked Price</p>
                    <p className="font-heading text-xl font-extrabold text-slate-900 dark:text-white">
                      ₹{order.lockedPrice.toLocaleString()}
                    </p>
                    {order.status === 'REQUESTED' && (
                      <p className="text-[11px] text-amber-600 dark:text-amber-400">
                        Expires at {new Date(order.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    )}
                  </div>
                </div>

                {/* Timeline */}
                <div className="py-4">
                  <OrderTimeline status={order.status} statusHistory={order.statusHistory} />
                </div>

                {/* Action Row */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <Truck className="h-4 w-4 text-[#1FB6C1]" />
                    <span>Vehicle: {order.supplier?.vehicleNumber || 'Assigned'}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {['REQUESTED', 'ACCEPTED'].includes(order.status) && (
                      <button
                        type="button"
                        onClick={() => cancelMutation.mutate(order._id)}
                        disabled={cancelMutation.isPending}
                        className="rounded-xl border border-rose-200 px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300"
                      >
                        Cancel Booking
                      </button>
                    )}

                    {(order.status === 'DELIVERED' ||
                      (order.status === 'COMPLETED' && order.paymentStatus !== 'PAID')) && (
                        <button
                          type="button"
                          onClick={() => payMutation.mutate(order._id)}
                          disabled={payMutation.isPending}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          {order.paymentStatus === 'PAID' ? 'Confirm Delivery' : 'Confirm & Pay on Delivery'}
                        </button>
                      )}

                    {order.status === 'COMPLETED' && !order.review && (
                      <button
                        type="button"
                        onClick={() => {
                          setRatings({ serviceRating: 5, timeRating: 5, qualityRating: 5, comment: '' });
                          setRateOrder(order);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B3C5D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#092f4a] dark:bg-[#1FB6C1] dark:text-slate-950"
                      >
                        <Star className="h-3.5 w-3.5" />
                        Rate Supplier
                      </button>
                    )}

                    {order.review && (
                      <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Rated ({order.review.qualityRating}★ Quality)
                      </span>
                    )}

                    {order.status === 'COMPLETED' && !order.complaint && (
                      <button
                        type="button"
                        onClick={() => setComplaintOrder(order)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 px-3.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300"
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Report Issue
                      </button>
                    )}

                    {order.complaint && (
                      <span className="inline-flex items-center gap-1 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                        Complaint: {order.complaint.status}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Rate Modal */}
      <Modal
        open={Boolean(rateOrder)}
        onClose={() => setRateOrder(null)}
        title={`Rate ${rateOrder?.supplier?.businessName || 'Supplier'}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            reviewMutation.mutate({ orderId: rateOrder._id, ...ratings });
          }}
          className="space-y-4"
        >
          {[
            { key: 'serviceRating', label: 'Service & Driver Behaviour' },
            { key: 'timeRating', label: 'Timeliness & Punctuality' },
            { key: 'qualityRating', label: 'Water Quality & Cleanliness' },
          ].map((field) => (
            <div key={field.key} className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {field.label}
              </span>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRatings((r) => ({ ...r, [field.key]: star }))}
                    className="p-1"
                  >
                    <Star
                      className={`h-5 w-5 ${
                        ratings[field.key] >= star
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-300 dark:text-slate-600'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
          ))}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Review Comment
            </label>
            <textarea
              rows={3}
              value={ratings.comment}
              onChange={(e) => setRatings((r) => ({ ...r, comment: e.target.value }))}
              placeholder="Share feedback on water clarity, billing fairness, and arrival time..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRateOrder(null)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={reviewMutation.isPending}
              className="rounded-xl bg-[#0B3C5D] px-5 py-2 text-sm font-semibold text-white"
            >
              Submit Rating
            </button>
          </div>
        </form>
      </Modal>

      {/* Complaint Modal */}
      <Modal
        open={Boolean(complaintOrder)}
        onClose={() => setComplaintOrder(null)}
        title={`File Complaint — ${complaintOrder?.orderCode || ''}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            complaintMutation.mutate({ orderId: complaintOrder._id, ...complaintForm });
          }}
          className="space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Issue Category
            </label>
            <select
              value={complaintForm.category}
              onChange={(e) => setComplaintForm((f) => ({ ...f, category: e.target.value }))}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <option value="OVERCHARGED">Overcharged Above Locked / Official Cap</option>
              <option value="LATE">Late Delivery</option>
              <option value="QUALITY">Poor Water Quality / Contamination</option>
              <option value="NO_SHOW">Driver No-Show</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Describe what happened (min 10 chars)
            </label>
            <textarea
              required
              minLength={10}
              rows={4}
              value={complaintForm.description}
              onChange={(e) => setComplaintForm((f) => ({ ...f, description: e.target.value }))}
              placeholder="Provide details for BWSSB ward officials..."
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setComplaintOrder(null)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={complaintMutation.isPending}
              className="rounded-xl bg-rose-600 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              Submit Complaint
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
