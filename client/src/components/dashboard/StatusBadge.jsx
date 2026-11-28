const STYLES = {
  pending: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  delivered: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  cancelled: 'bg-rose-50 text-rose-700 ring-rose-600/20',
};
const DOTS = { pending: 'bg-amber-500', delivered: 'bg-emerald-500', cancelled: 'bg-rose-500' };
const LABELS = { pending: 'Pending', delivered: 'Delivered', cancelled: 'Cancelled' };

export default function StatusBadge({ status }) {
  if (!status) return null;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${STYLES[status]}`}>
      <span className={`size-1.5 rounded-full ${DOTS[status]}`} aria-hidden="true" />
      {LABELS[status]}
    </span>
  );
}
