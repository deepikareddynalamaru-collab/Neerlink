import { Check, Clock, Truck, XCircle } from 'lucide-react';

const HAPPY_STEPS = [
  { key: 'REQUESTED', label: 'Requested' },
  { key: 'ACCEPTED', label: 'Accepted' },
  { key: 'ON_THE_WAY', label: 'On the Way' },
  { key: 'DELIVERED', label: 'Delivered' },
  { key: 'COMPLETED', label: 'Completed' },
];

export default function OrderTimeline({ status, statusHistory = [] }) {
  const isTerminalFailure = ['REJECTED', 'CANCELLED', 'EXPIRED'].includes(status);
  const currentIdx = HAPPY_STEPS.findIndex((s) => s.key === status);

  return (
    <div className="space-y-3">
      {isTerminalFailure ? (
        <div className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
          <XCircle className="h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Order {status.replace(/_/g, ' ')}</p>
            {statusHistory.length > 0 && (
              <p className="text-xs opacity-85">
                {statusHistory[statusHistory.length - 1].note}
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-5 gap-2">
          {HAPPY_STEPS.map((step, idx) => {
            const done = currentIdx >= idx;
            const active = currentIdx === idx;
            const historyItem = statusHistory.find((h) => h.status === step.key);
            return (
              <div key={step.key} className="flex flex-col items-center text-center">
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full border text-xs font-bold transition-colors ${
                    done
                      ? 'border-[#0B3C5D] bg-[#0B3C5D] text-white dark:border-[#1FB6C1] dark:bg-[#1FB6C1] dark:text-slate-950'
                      : 'border-slate-300 bg-white text-slate-400 dark:border-slate-700 dark:bg-slate-800'
                  } ${active ? 'ring-4 ring-[#1FB6C1]/25' : ''}`}
                >
                  {done ? (
                    step.key === 'ON_THE_WAY' ? (
                      <Truck className="h-4 w-4" />
                    ) : (
                      <Check className="h-4 w-4" />
                    )
                  ) : (
                    <Clock className="h-3.5 w-3.5" />
                  )}
                </div>
                <span
                  className={`mt-1.5 text-[11px] font-medium ${
                    done
                      ? 'text-slate-900 dark:text-slate-100'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {step.label}
                </span>
                {historyItem && (
                  <span className="mt-0.5 hidden text-[10px] text-slate-400 sm:block">
                    {new Date(historyItem.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
