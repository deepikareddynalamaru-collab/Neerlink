import { AlertCircle, Droplets, RefreshCw } from 'lucide-react';

export function SkeletonCard({ count = 3 }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="mb-3 h-5 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="mb-4 h-4 w-1/2 rounded bg-slate-100 dark:bg-slate-800" />
          <div className="space-y-2">
            <div className="h-10 rounded-xl bg-slate-100 dark:bg-slate-800" />
            <div className="h-10 rounded-xl bg-slate-100 dark:bg-slate-800" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonTable({ rows = 5 }) {
  return (
    <div className="animate-pulse space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="h-6 w-48 rounded bg-slate-200 dark:bg-slate-800" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-12 w-full rounded-xl bg-slate-100 dark:bg-slate-800" />
      ))}
    </div>
  );
}

export function EmptyState({ title = 'Nothing here yet', description = '', action = null, icon: Icon = Droplets }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/80 p-10 text-center dark:border-slate-700 dark:bg-slate-900/60">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EAF6FB] text-[#0B3C5D] dark:bg-slate-800 dark:text-[#1FB6C1]">
        <Icon className="h-6 w-6" />
      </div>
      <h3 className="font-heading text-base font-semibold text-slate-900 dark:text-white">{title}</h3>
      {description && (
        <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message = 'Unable to load data.', onRetry = null }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50/70 p-8 text-center dark:border-rose-900 dark:bg-rose-950/30">
      <AlertCircle className="mb-2 h-8 w-8 text-rose-600 dark:text-rose-400" />
      <h3 className="font-heading text-base font-semibold text-rose-900 dark:text-rose-200">
        Something went wrong
      </h3>
      <p className="mt-1 max-w-md text-sm text-rose-700 dark:text-rose-300">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700"
        >
          <RefreshCw className="h-4 w-4" />
          Retry
        </button>
      )}
    </div>
  );
}
