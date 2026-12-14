import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Bell, CheckCheck } from 'lucide-react';
import api from '../api/client';
import Navbar from '../components/layout/Navbar';
import { EmptyState, ErrorState, SkeletonTable } from '../components/ui/States';

export default function NotificationsPage() {
  const queryClient = useQueryClient();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['notifications-page'],
    queryFn: async () => {
      const res = await api.get('/notifications?limit=50');
      return res.data.data;
    },
  });

  const markReadMutation = useMutation({
    mutationFn: (id) => api.patch(`/notifications/${id}/read`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications-page'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-badge'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => api.patch('/notifications/read-all'),
    onSuccess: () => {
      toast.success('All notifications marked as read');
      queryClient.invalidateQueries({ queryKey: ['notifications-page'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-badge'] });
    },
  });

  const items = data?.items || [];

  return (
    <div className="min-h-screen bg-[#F6FAFC] dark:bg-slate-950">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="font-heading text-2xl font-bold text-slate-900 dark:text-white">
              Notifications
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Booking alerts, verification updates, price cap warnings, and complaint resolutions.
            </p>
          </div>
          {items.some((n) => !n.isRead) && (
            <button
              type="button"
              onClick={() => markAllMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B3C5D] px-4 py-2 text-xs font-semibold text-white dark:bg-[#1FB6C1] dark:text-slate-950"
            >
              <CheckCheck className="h-4 w-4" />
              Mark All Read
            </button>
          )}
        </div>

        {isLoading ? (
          <SkeletonTable rows={5} />
        ) : isError ? (
          <ErrorState message="Could not load notifications." onRetry={refetch} />
        ) : items.length === 0 ? (
          <EmptyState icon={Bell} title="No notifications yet" description="You're all caught up!" />
        ) : (
          <div className="space-y-3">
            {items.map((n) => (
              <div
                key={n._id}
                className={`flex items-start justify-between gap-4 rounded-2xl border p-4 transition-colors ${
                  n.isRead
                    ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                    : 'border-[#1FB6C1] bg-[#EAF6FB]/70 dark:border-cyan-800 dark:bg-cyan-950/30'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-[#0B3C5D] shadow-2xs dark:bg-slate-800 dark:text-cyan-300">
                      {n.type.replace(/_/g, ' ')}
                    </span>
                    <span className="text-xs text-slate-400">
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-slate-800 dark:text-slate-100">
                    {n.message}
                  </p>
                </div>
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => markReadMutation.mutate(n._id)}
                    className="shrink-0 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    Mark read
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
