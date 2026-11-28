import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronDown, CircleAlert, FileText, Mail, MapPin, PackageOpen, Phone, RotateCw, X } from 'lucide-react';
import { useApi } from '../../hooks/useApi.js';
import { useEscapeKey, useLockBodyScroll } from '../../hooks/ui.js';
import {
  avatarColor, formatDate, formatDateTime, formatMoney, formatNumber, formatPhone, initials, PAYMENT_LABELS,
} from '../../lib/format.js';
import StatusBadge from './StatusBadge.jsx';
import { TABS } from './StatusTabs.jsx';
import { Spinner } from '../ui/Spinner.jsx';

function Stat({ label, value, tone = 'text-slate-900' }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className={`mt-0.5 text-lg font-bold tabular-nums ${tone}`}>{value}</p>
    </div>
  );
}

function OrderCard({ order }) {
  const [open, setOpen] = useState(false);
  const rx = order.items.some((i) => i.requiresPrescription);
  return (
    <li className="rounded-xl border border-slate-200 bg-white">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 p-3.5 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold text-slate-900">{order.orderNumber}</span>
            <StatusBadge status={order.status} />
            {rx && (
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-700 ring-1 ring-inset ring-violet-600/20">
                <FileText className="size-3" aria-hidden="true" /> Rx
              </span>
            )}
          </span>
          <span className="mt-1 block text-sm text-slate-500">
            {formatDateTime(order.createdAt)} · {order.items.length} {order.items.length === 1 ? 'item' : 'items'}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block font-semibold text-slate-900 tabular-nums">{formatMoney(order.totalPaise)}</span>
          <span className="block text-xs text-slate-500">{PAYMENT_LABELS[order.paymentMethod]}</span>
        </span>
        <ChevronDown className={`size-4 shrink-0 text-slate-400 transition ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      {open && (
        <div className="border-t border-slate-100 px-3.5 pb-3.5 pt-2">
          <ul className="divide-y divide-slate-100 text-sm">
            {order.items.map((item, i) => (
              <li key={i} className="flex items-start justify-between gap-3 py-2">
                <span className="min-w-0 text-slate-700">
                  {item.name}
                  {item.requiresPrescription && <span className="ml-1.5 text-xs font-medium text-violet-600">Rx</span>}
                  <span className="block text-xs text-slate-400">{item.quantity} × {formatMoney(item.unitPricePaise)}</span>
                </span>
                <span className="shrink-0 font-medium text-slate-800 tabular-nums">{formatMoney(item.quantity * item.unitPricePaise)}</span>
              </li>
            ))}
          </ul>
          {order.deliveredAt && (
            <p className="mt-2 text-xs text-emerald-700">Delivered {formatDateTime(order.deliveredAt)}</p>
          )}
        </div>
      )}
    </li>
  );
}

function DrawerBody({ data }) {
  const { customer, stats, orders } = data;
  const [filter, setFilter] = useState('all');
  const shown = useMemo(() => (filter === 'all' ? orders : orders.filter((o) => o.status === filter)), [orders, filter]);
  const counts = { all: stats.totalOrders, pending: stats.pending, delivered: stats.delivered, cancelled: stats.cancelled };

  return (
    <>
      <div className="flex items-center gap-4 px-5 pb-5 sm:px-6">
        <span className={`grid size-14 shrink-0 place-items-center rounded-2xl text-lg font-bold ${avatarColor(customer.id)}`} aria-hidden="true">
          {initials(customer.name)}
        </span>
        <div className="min-w-0">
          <h2 id="customer-drawer-title" className="truncate text-xl font-bold text-slate-900">{customer.name}</h2>
          <p className="text-sm text-slate-500">Customer since {formatDate(customer.createdAt)}</p>
        </div>
      </div>

      <div className="space-y-6 px-5 pb-8 sm:px-6">
        <section aria-label="Contact details" className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4 text-sm">
          <a href={`tel:+91${customer.phone}`} className="flex items-center gap-3 text-slate-700 hover:text-teal-700">
            <Phone className="size-4 shrink-0 text-slate-400" aria-hidden="true" /> {formatPhone(customer.phone)}
          </a>
          {customer.email && (
            <a href={`mailto:${customer.email}`} className="flex min-w-0 items-center gap-3 text-slate-700 hover:text-teal-700">
              <Mail className="size-4 shrink-0 text-slate-400" aria-hidden="true" /> <span className="truncate">{customer.email}</span>
            </a>
          )}
          <p className="flex items-start gap-3 text-slate-700">
            <MapPin className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden="true" /> {customer.address || customer.city}
          </p>
          {stats.lastOrderAt && (
            <p className="flex items-center gap-3 text-slate-700">
              <CalendarDays className="size-4 shrink-0 text-slate-400" aria-hidden="true" /> Last order {formatDate(stats.lastOrderAt)}
            </p>
          )}
        </section>

        <section aria-label="Order statistics" className="grid grid-cols-2 gap-3">
          <Stat label="Total orders" value={formatNumber(stats.totalOrders)} />
          <Stat label="Spent (delivered)" value={formatMoney(stats.totalSpentPaise)} tone="text-teal-700" />
          <Stat label="Pending" value={formatNumber(stats.pending)} tone={stats.pending ? 'text-amber-600' : 'text-slate-900'} />
          <Stat label="Cancelled" value={formatNumber(stats.cancelled)} tone={stats.cancelled ? 'text-rose-600' : 'text-slate-900'} />
        </section>

        <section aria-labelledby="order-history-title">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 id="order-history-title" className="font-semibold text-slate-900">Order history</h3>
            {orders.length > 0 && <span className="text-xs text-slate-500">Newest first</span>}
          </div>

          {orders.length === 0 ? (
            <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 px-6 py-10 text-center">
              <PackageOpen className="size-8 text-slate-300" aria-hidden="true" />
              <p className="mt-3 font-medium text-slate-800">No orders yet</p>
              <p className="mt-1 text-sm text-slate-500">This customer has signed up but hasn't placed an order.</p>
            </div>
          ) : (
            <>
              <div className="-mx-5 mb-3 flex gap-2 overflow-x-auto px-5 scrollbar-none sm:-mx-6 sm:px-6">
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setFilter(t.id)}
                    aria-pressed={filter === t.id}
                    className={`shrink-0 rounded-full px-3 py-1 text-sm font-medium ring-1 ring-inset transition ${
                      filter === t.id ? 'bg-teal-600 text-white ring-teal-600' : 'bg-white text-slate-600 ring-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {t.label} <span className="tabular-nums opacity-80">{counts[t.id]}</span>
                  </button>
                ))}
              </div>
              {shown.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
                  No {filter} orders for this customer.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {shown.map((o) => <OrderCard key={o.id} order={o} />)}
                </ul>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}

/**
 * Slide-over panel: full screen on phones, a 32rem panel from the right on
 * larger screens, so the list stays visible behind it on laptops.
 */
export default function CustomerDrawer({ customerId, onClose }) {
  const open = Boolean(customerId);
  const { data, error, loading, reload } = useApi(open ? `/customers/${customerId}` : null);
  const closeBtn = useRef(null);
  const lastFocus = useRef(null);

  useLockBodyScroll(open);
  useEscapeKey(open, onClose);

  useEffect(() => {
    if (!open) return;
    lastFocus.current = document.activeElement;
    closeBtn.current?.focus();
    return () => lastFocus.current?.focus?.();
  }, [open]);

  if (!open) return null;
  const stale = data && String(data.customer.id) !== String(customerId);

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="customer-drawer-title"
        className="absolute inset-y-0 right-0 flex w-full flex-col bg-slate-50 shadow-2xl sm:max-w-lg sm:rounded-l-2xl"
      >
        <div className="flex items-center justify-between px-5 py-4 sm:px-6">
          <p className="text-sm font-medium text-slate-500">Customer details</p>
          <button
            ref={closeBtn}
            type="button"
            onClick={onClose}
            className="grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-200/60 hover:text-slate-800"
            aria-label="Close customer details"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain">
          {error ? (
            <div className="m-5 flex flex-col items-center rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700 sm:m-6">
              <CircleAlert className="size-7" aria-hidden="true" />
              <p id="customer-drawer-title" className="mt-2 font-medium">{error.status === 404 ? 'Customer not found' : "Couldn't load this customer"}</p>
              <p className="mt-1 text-rose-600/90">{error.message}</p>
              {error.status !== 404 && (
                <button type="button" onClick={reload} className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 font-semibold ring-1 ring-rose-200">
                  <RotateCw className="size-4" aria-hidden="true" /> Retry
                </button>
              )}
            </div>
          ) : !data || stale || (loading && !data) ? (
            <div className="grid place-items-center py-24">
              <Spinner className="size-7 text-teal-600" label="Loading customer" />
              <span id="customer-drawer-title" className="sr-only">Loading customer</span>
            </div>
          ) : (
            <DrawerBody key={data.customer.id} data={data} />
          )}
        </div>
      </div>
    </div>
  );
}
