import { CircleAlert, CircleCheck, Clock, Package, RotateCw, Users } from 'lucide-react';
import { formatNumber } from '../../lib/format.js';

const pct = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);

function buildCards(s) {
  return [
    {
      key: 'total', tab: 'all', label: 'Total Orders', value: s.totalOrders, icon: Package,
      tone: 'bg-teal-50 text-teal-600', note: `${formatNumber(s.cancelledOrders)} cancelled`,
    },
    {
      key: 'pending', tab: 'pending', label: 'Pending Orders', value: s.pendingOrders, icon: Clock,
      tone: 'bg-amber-50 text-amber-600',
      note: s.pendingOrders ? 'Needs action' : 'Nothing waiting right now',
      highlight: s.pendingOrders > 0,
    },
    {
      key: 'delivered', tab: 'delivered', label: 'Delivered Orders', value: s.deliveredOrders, icon: CircleCheck,
      tone: 'bg-emerald-50 text-emerald-600', note: `${pct(s.deliveredOrders, s.totalOrders)}% delivery rate`,
    },
    {
      key: 'customers', tab: 'all', label: 'Total Customers', value: s.totalCustomers, icon: Users,
      tone: 'bg-sky-50 text-sky-600', note: 'Registered customers',
    },
  ];
}

function CardSkeleton() {
  return (
    <div className="animate-pulse rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex justify-between">
        <div className="h-4 w-24 rounded bg-slate-200" />
        <div className="size-10 rounded-xl bg-slate-100" />
      </div>
      <div className="mt-3 h-8 w-20 rounded bg-slate-200" />
      <div className="mt-3 h-3 w-32 rounded bg-slate-100" />
    </div>
  );
}

/**
 * Cards stack 1-up on phones, 2-up on tablets, 4-up on laptops.
 * Clicking a card jumps the customer list to the matching tab.
 */
export default function SummaryCards({ summary, loading, error, onRetry, onSelectTab }) {
  if (error && !summary) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
        <CircleAlert className="size-5" aria-hidden="true" />
        <span className="flex-1">Couldn't load the summary: {error.message}</span>
        <button type="button" onClick={onRetry} className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 font-semibold ring-1 ring-rose-200 hover:bg-rose-100">
          <RotateCw className="size-4" aria-hidden="true" /> Retry
        </button>
      </div>
    );
  }

  return (
    <section aria-label="Order summary" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      {!summary && loading
        ? Array.from({ length: 4 }, (_, i) => <CardSkeleton key={i} />)
        : summary &&
          buildCards(summary).map(({ key, tab, label, value, icon: Icon, tone, note, highlight }) => (
            <button
              key={key}
              type="button"
              onClick={() => onSelectTab(tab)}
              className="group min-w-0 rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 sm:p-5"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[13px] font-medium leading-snug text-slate-500 sm:text-sm">{label}</span>
                <span className={`grid size-8 shrink-0 place-items-center rounded-lg sm:size-10 sm:rounded-xl ${tone}`}>
                  <Icon className="size-4 sm:size-5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-1 text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-3xl">{formatNumber(value)}</p>
              <p className={`mt-1.5 text-xs sm:mt-2 sm:text-sm ${highlight ? 'font-medium text-amber-700' : 'text-slate-500'}`}>{note}</p>
            </button>
          ))}
    </section>
  );
}
