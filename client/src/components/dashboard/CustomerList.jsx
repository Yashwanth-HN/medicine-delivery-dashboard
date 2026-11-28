import { ChevronRight, Inbox, SearchX } from 'lucide-react';
import { avatarColor, formatDate, formatPhone, formatRelative, initials } from '../../lib/format.js';
import StatusBadge from './StatusBadge.jsx';

function Avatar({ customer, size = 'size-10' }) {
  return (
    <span className={`grid ${size} shrink-0 place-items-center rounded-full text-sm font-semibold ${avatarColor(customer.id)}`} aria-hidden="true">
      {initials(customer.name)}
    </span>
  );
}

function LastOrder({ customer }) {
  if (!customer.lastOrderAt) return <span className="text-sm text-slate-400">No orders yet</span>;
  return (
    <span className="flex flex-col items-start gap-1">
      <span className="text-sm text-slate-700">
        {formatDate(customer.lastOrderAt)}
        <span className="text-slate-400"> · {formatRelative(customer.lastOrderAt)}</span>
      </span>
      <StatusBadge status={customer.lastOrderStatus} />
    </span>
  );
}

export function EmptyState({ search, tab, hasFilters, onReset }) {
  const searching = Boolean(search) || hasFilters;
  const Icon = searching ? SearchX : Inbox;
  const TAB_COPY = {
    pending: ['No customers with pending orders', 'All caught up: every order has been delivered or cancelled.'],
    delivered: ['No delivered orders yet', 'Customers appear here once an order is delivered.'],
    cancelled: ['No cancelled orders', 'Customers appear here if an order gets cancelled.'],
    all: ['No customers yet', 'Customers will appear here after their first sign-up.'],
  };
  const [title, text] = searching
    ? [search ? `No customers match “${search}”` : 'No customers match these filters', 'Try a different name or phone number, or clear the filters.']
    : TAB_COPY[tab];
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-slate-100 text-slate-400">
        <Icon className="size-7" aria-hidden="true" />
      </span>
      <h3 className="mt-4 font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>
      {searching && (
        <button type="button" onClick={onReset} className="mt-5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700">
          Clear search and filters
        </button>
      )}
    </div>
  );
}

function RowsSkeleton() {
  return (
    <ul className="divide-y divide-slate-100" aria-hidden="true">
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="flex animate-pulse items-center gap-4 px-4 py-4 sm:px-6">
          <span className="size-10 rounded-full bg-slate-200" />
          <span className="flex-1 space-y-2">
            <span className="block h-3.5 w-40 rounded bg-slate-200" />
            <span className="block h-3 w-24 rounded bg-slate-100" />
          </span>
          <span className="hidden h-3.5 w-24 rounded bg-slate-100 md:block" />
        </li>
      ))}
    </ul>
  );
}

/**
 * md and up: a real table (scrolls sideways if it ever gets too tight).
 * Phones: one tappable card per customer, so nothing is cut off or hidden.
 */
export default function CustomerList({ customers, loading, onOpen }) {
  if (!customers) return loading ? <RowsSkeleton /> : null;

  return (
    <div className={`transition-opacity ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
      {/* Phones */}
      <ul className="divide-y divide-slate-100 md:hidden">
        {customers.map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => onOpen(c.id)} className="flex w-full items-center gap-3 px-4 py-4 text-left active:bg-slate-50">
              <Avatar customer={c} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold text-slate-900">{c.name}</span>
                  <span className="shrink-0 text-xs font-medium text-slate-500 tabular-nums">
                    {c.orderCount} {c.orderCount === 1 ? 'order' : 'orders'}
                  </span>
                </span>
                <span className="mt-0.5 block truncate text-sm text-slate-500">{formatPhone(c.phone)} · {c.city}</span>
                <span className="mt-1.5 flex items-center gap-2 text-xs text-slate-500">
                  {c.lastOrderAt ? (
                    <>
                      <StatusBadge status={c.lastOrderStatus} />
                      <span className="truncate">Last order {formatRelative(c.lastOrderAt)}</span>
                    </>
                  ) : (
                    <span className="text-slate-400">No orders yet</span>
                  )}
                </span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-slate-300" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>

      {/* Tablets and laptops */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[720px] text-left">
          <thead>
            <tr className="border-y border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <th scope="col" className="px-6 py-3">Customer</th>
              <th scope="col" className="px-4 py-3">Contact</th>
              <th scope="col" className="px-4 py-3">City</th>
              <th scope="col" className="px-4 py-3 text-right">Orders</th>
              <th scope="col" className="px-4 py-3">Last order</th>
              <th scope="col" className="w-10 px-4 py-3"><span className="sr-only">Open</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {customers.map((c) => (
              // The whole row is clickable for mouse users; the name is a real button for keyboard users.
              <tr key={c.id} onClick={() => onOpen(c.id)} className="group cursor-pointer transition hover:bg-teal-50/40">
                <td className="px-6 py-3.5">
                  <div className="flex items-center gap-3">
                    <Avatar customer={c} size="size-9" />
                    <div className="min-w-0">
                      <button type="button" className="truncate font-semibold text-slate-900 outline-none group-hover:text-teal-700 focus-visible:underline">
                        {c.name}
                      </button>
                      <p className="max-w-[220px] truncate text-sm text-slate-500">{c.email}</p>
                    </div>
                  </div>
                </td>
                <td className="whitespace-nowrap px-4 py-3.5 text-sm text-slate-700 tabular-nums">{formatPhone(c.phone)}</td>
                <td className="whitespace-nowrap px-4 py-3.5 text-sm text-slate-700">{c.city}</td>
                <td className="px-4 py-3.5 text-right text-sm font-semibold text-slate-900 tabular-nums">{c.orderCount}</td>
                <td className="px-4 py-3.5"><LastOrder customer={c} /></td>
                <td className="px-4 py-3.5">
                  <ChevronRight className="size-5 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-teal-600" aria-hidden="true" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
