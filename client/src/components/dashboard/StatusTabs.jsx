export const TABS = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'cancelled', label: 'Cancelled' },
];

/** Scrolls horizontally on narrow phones instead of wrapping or overflowing. */
export default function StatusTabs({ value, counts, onChange }) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:px-0">
      <div role="tablist" aria-label="Filter customers by order status" className="inline-flex min-w-full gap-1 border-b border-slate-200 sm:min-w-0 sm:border-0 sm:rounded-xl sm:bg-slate-100 sm:p-1">
        {TABS.map((tab) => {
          const active = tab.id === value;
          const count = counts?.[tab.id];
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(tab.id)}
              className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap px-3.5 py-2.5 text-sm font-medium transition sm:rounded-lg sm:py-1.5 ${
                active
                  ? 'border-b-2 border-teal-600 text-teal-700 sm:border-0 sm:bg-white sm:text-slate-900 sm:shadow-sm'
                  : 'border-b-2 border-transparent text-slate-500 hover:text-slate-800 sm:border-0'
              }`}
            >
              {tab.label}
              {count !== undefined && (
                <span className={`rounded-full px-1.5 py-px text-xs tabular-nums ${active ? 'bg-teal-100 text-teal-800' : 'bg-slate-200/70 text-slate-600'}`}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
