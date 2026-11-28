import { useState } from 'react';
import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';

const selectCls =
  'block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-xs outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-500/15';

function Field({ label, children }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs font-medium text-slate-500">{label}</span>
      {children}
    </label>
  );
}

/**
 * Search is always visible. On phones the filters fold behind a "Filters"
 * button (with a count of active ones); from md up they sit inline.
 */
export default function CustomerToolbar({ search, onSearchChange, filters, cities, onFilterChange, onReset, activeFilterCount }) {
  const [showFilters, setShowFilters] = useState(false);

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-[18px] -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by name or phone…"
            aria-label="Search customers by name or phone"
            maxLength={100}
            className="block w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-sm shadow-xs outline-none placeholder:text-slate-400 focus:border-teal-500 focus:ring-4 focus:ring-teal-500/15 [&::-webkit-search-cancel-button]:hidden"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Clear search"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowFilters((s) => !s)}
          aria-expanded={showFilters}
          aria-controls="customer-filters"
          aria-label={activeFilterCount ? `Filters (${activeFilterCount} active)` : 'Filters'}
          className="relative inline-flex shrink-0 items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 shadow-xs hover:bg-slate-50 md:hidden"
        >
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          <span className="hidden min-[380px]:inline">Filters</span>
          {activeFilterCount > 0 && (
            <span className="grid size-5 place-items-center rounded-full bg-teal-600 text-[11px] font-bold text-white">{activeFilterCount}</span>
          )}
        </button>
      </div>

      <div
        id="customer-filters"
        className={`${showFilters ? 'grid' : 'hidden'} grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 md:grid md:grid-cols-[repeat(4,minmax(0,1fr))_auto] md:items-end md:border-0 md:bg-transparent md:p-0`}
      >
        <Field label="Ordered from">
          <input type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => onFilterChange({ from: e.target.value })} className={selectCls} />
        </Field>
        <Field label="Ordered to">
          <input type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => onFilterChange({ to: e.target.value })} className={selectCls} />
        </Field>
        <Field label="City">
          <select value={filters.city} onChange={(e) => onFilterChange({ city: e.target.value })} className={selectCls}>
            <option value="">All cities</option>
            {cities.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="Sort by">
          <select value={filters.sort} onChange={(e) => onFilterChange({ sort: e.target.value })} className={selectCls}>
            <option value="recent">Most recent order</option>
            <option value="orders">Most orders</option>
            <option value="name">Name (A–Z)</option>
          </select>
        </Field>
        <button
          type="button"
          onClick={onReset}
          disabled={activeFilterCount === 0 && !search}
          className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 md:col-span-1"
        >
          <RotateCcw className="size-4" aria-hidden="true" /> Reset
        </button>
      </div>
    </div>
  );
}
