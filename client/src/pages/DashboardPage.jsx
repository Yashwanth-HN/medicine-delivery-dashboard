import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { CircleAlert, RotateCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useApi } from '../hooks/useApi.js';
import { useDebouncedValue } from '../hooks/ui.js';
import SummaryCards from '../components/dashboard/SummaryCards.jsx';
import StatusTabs from '../components/dashboard/StatusTabs.jsx';
import CustomerToolbar from '../components/dashboard/CustomerToolbar.jsx';
import CustomerList, { EmptyState } from '../components/dashboard/CustomerList.jsx';
import Pagination from '../components/dashboard/Pagination.jsx';
import CustomerDrawer from '../components/dashboard/CustomerDrawer.jsx';
import { Spinner } from '../components/ui/Spinner.jsx';

const PAGE_SIZE = 10;
const FILTER_KEYS = ['q', 'status', 'from', 'to', 'city', 'sort', 'page'];

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

/**
 * All list state (search, tab, filters, page, open customer) lives in the URL,
 * so refresh, back/forward and shared links all keep the same view.
 */
export default function DashboardPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const listRef = useRef(null);

  const q = params.get('q') ?? '';
  const filters = {
    status: params.get('status') ?? 'all',
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    city: params.get('city') ?? '',
    sort: params.get('sort') ?? 'recent',
  };
  const page = Math.max(1, Number(params.get('page')) || 1);
  const customerId = params.get('customer');

  const updateParams = useCallback(
    (patch, { resetPage = true } = {}) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(patch)) {
            if (v === '' || v == null || (k === 'status' && v === 'all') || (k === 'sort' && v === 'recent')) next.delete(k);
            else next.set(k, v);
          }
          if (resetPage && !('page' in patch)) next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );

  // Search box: type freely, the URL (and the API call) updates 300 ms after typing stops.
  const [searchInput, setSearchInput] = useState(q);
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const committed = useRef(debouncedSearch);
  committed.current = debouncedSearch;
  useEffect(() => {
    if (debouncedSearch.trim() !== q) updateParams({ q: debouncedSearch.trim() });
  }, [debouncedSearch]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // q changed from outside the box (back button, reset): mirror it.
    if (q !== committed.current.trim()) setSearchInput(q);
  }, [q]);

  const listPath = useMemo(() => {
    const sp = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE), sort: filters.sort, status: filters.status });
    if (q) sp.set('search', q);
    for (const k of ['from', 'to', 'city']) if (filters[k]) sp.set(k, filters[k]);
    return `/customers?${sp}`;
  }, [q, page, filters.sort, filters.status, filters.from, filters.to, filters.city]); // eslint-disable-line react-hooks/exhaustive-deps

  const summary = useApi('/dashboard/summary');
  const list = useApi(listPath);
  const cities = useApi('/customers/cities');

  const activeFilterCount = ['from', 'to', 'city'].filter((k) => filters[k]).length + (filters.sort !== 'recent' ? 1 : 0);
  const hasFilters = Boolean(filters.from || filters.to || filters.city);

  const resetAll = () => {
    setSearchInput('');
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      FILTER_KEYS.forEach((k) => next.delete(k));
      return next;
    }, { replace: true });
  };

  const selectTab = (status, { scroll = false } = {}) => {
    updateParams({ status });
    if (scroll) listRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Opening pushes a history entry, so the phone back button closes the drawer.
  const openCustomer = (id) => {
    const next = new URLSearchParams(params);
    next.set('customer', String(id));
    setParams(next, { state: { drawer: true } });
  };
  const closeCustomer = useCallback(() => {
    if (location.state?.drawer) navigate(-1);
    else updateParams({ customer: null }, { resetPage: false });
  }, [location.state, navigate, updateParams]);

  const data = list.data;
  const isEmpty = data && data.customers.length === 0;

  return (
    <div className="space-y-6 lg:space-y-8">
      <header className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {greeting()}, {user?.name?.split(' ')[0]}
          </h1>
          <p className="mt-1 text-slate-500">Here's what's happening with orders today.</p>
        </div>
        <p className="text-sm text-slate-500">
          {new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())}
        </p>
      </header>

      <SummaryCards
        summary={summary.data}
        loading={summary.loading}
        error={summary.error}
        onRetry={summary.reload}
        onSelectTab={(tab) => selectTab(tab, { scroll: true })}
      />

      <section ref={listRef} aria-labelledby="customers-title" className="scroll-mt-20 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="space-y-4 px-4 pb-4 pt-5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <h2 id="customers-title" className="text-lg font-semibold text-slate-900">Customers</h2>
              {list.loading && data && <Spinner className="size-4 text-teal-600" label="Updating list" />}
            </div>
            <StatusTabs value={filters.status} counts={data?.tabCounts} onChange={(s) => selectTab(s)} />
          </div>
          <CustomerToolbar
            search={searchInput}
            onSearchChange={setSearchInput}
            filters={filters}
            cities={cities.data?.cities ?? []}
            onFilterChange={updateParams}
            onReset={resetAll}
            activeFilterCount={activeFilterCount}
          />
        </div>

        {list.error ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <CircleAlert className="size-8 text-rose-500" aria-hidden="true" />
            <p className="mt-3 font-medium text-slate-900">Couldn't load customers</p>
            <p className="mt-1 text-sm text-slate-500">{list.error.message}</p>
            <button type="button" onClick={list.reload} className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700">
              <RotateCw className="size-4" aria-hidden="true" /> Try again
            </button>
          </div>
        ) : isEmpty ? (
          <EmptyState search={q} tab={filters.status} hasFilters={hasFilters} onReset={resetAll} />
        ) : (
          <>
            <CustomerList customers={data?.customers} loading={list.loading} onOpen={openCustomer} />
            {data && <Pagination {...data.pagination} onChange={(p) => updateParams({ page: p }, { resetPage: false })} />}
          </>
        )}
      </section>

      <CustomerDrawer customerId={customerId} onClose={closeCustomer} />
    </div>
  );
}
