const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const dateTimeFmt = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit',
});
const moneyFmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const numberFmt = new Intl.NumberFormat('en-IN');
const relFmt = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

export const formatDate = (iso) => (iso ? dateFmt.format(new Date(iso)) : '—');
export const formatDateTime = (iso) => (iso ? dateTimeFmt.format(new Date(iso)) : '—');
export const formatMoney = (paise) => moneyFmt.format((paise ?? 0) / 100);
export const formatNumber = (n) => numberFmt.format(n ?? 0);

export function formatRelative(iso, now = Date.now()) {
  if (!iso) return '';
  const days = Math.round((new Date(iso).getTime() - now) / 86_400_000);
  if (Math.abs(days) < 1) return 'today';
  if (Math.abs(days) < 30) return relFmt.format(days, 'day');
  if (Math.abs(days) < 365) return relFmt.format(Math.round(days / 30), 'month');
  return relFmt.format(Math.round(days / 365), 'year');
}

/** "9876543210" -> "+91 98765 43210" */
export function formatPhone(digits) {
  if (!digits || digits.length !== 10) return digits ?? '';
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
}

export function initials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts.at(-1)[0] : '')).toUpperCase() || '?';
}

const AVATAR_COLORS = [
  'bg-teal-100 text-teal-700', 'bg-sky-100 text-sky-700', 'bg-violet-100 text-violet-700',
  'bg-amber-100 text-amber-800', 'bg-rose-100 text-rose-700', 'bg-lime-100 text-lime-800',
];
export const avatarColor = (id) => AVATAR_COLORS[(id ?? 0) % AVATAR_COLORS.length];

export const PAYMENT_LABELS = { cod: 'Cash on delivery', upi: 'UPI', card: 'Card' };
