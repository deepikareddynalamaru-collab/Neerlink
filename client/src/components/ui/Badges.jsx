import { AlertTriangle, CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';

export function PriceBadge({ badge = 'GREEN', overCapPercent = 0, maxCap = null }) {
  const styles = {
    GREEN: {
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
      label: 'Within Official Cap',
      Icon: CheckCircle2,
    },
    AMBER: {
      cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
      label: overCapPercent ? `+${overCapPercent}% Above Cap` : 'Up to 10% Above Cap',
      Icon: AlertTriangle,
    },
    RED: {
      cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800',
      label: overCapPercent ? `Overpriced (+${overCapPercent}%)` : 'Above Official Cap',
      Icon: ShieldAlert,
    },
  };

  const cfg = styles[badge] || styles.GREEN;
  const Icon = cfg.Icon;

  return (
    <span
      title={maxCap ? `BWSSB zone cap: ₹${maxCap}` : 'Official price transparency status'}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.cls}`}
    >
      <Icon className="h-3.5 w-3.5" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function StatusChip({ status }) {
  const map = {
    REQUESTED: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
    ACCEPTED: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800',
    ON_THE_WAY: 'bg-cyan-50 text-cyan-800 border-cyan-200 dark:bg-cyan-950/50 dark:text-cyan-300 dark:border-cyan-800',
    DELIVERED: 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800',
    COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    REJECTED: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    CANCELLED: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    EXPIRED: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    PENDING: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    VERIFIED: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    SUSPENDED: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    OPEN: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    IN_REVIEW: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    RESOLVED: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
        map[status] || 'bg-slate-100 text-slate-700 border-slate-200'
      }`}
    >
      {status?.replace(/_/g, ' ')}
    </span>
  );
}

export function VerifiedBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF6FB] px-2.5 py-0.5 text-xs font-semibold text-[#0B3C5D] dark:bg-cyan-950/60 dark:text-cyan-300">
      <ShieldCheck className="h-3.5 w-3.5 text-[#1FB6C1]" />
      BWSSB Verified
    </span>
  );
}
