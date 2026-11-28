import { ChevronLeft, ChevronRight } from 'lucide-react';

/** Page numbers with ellipses, e.g. 1 … 4 5 6 … 12 */
function pageList(page, totalPages) {
  const pages = new Set([1, totalPages, page - 1, page, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push(`gap-${p}`);
    out.push(p);
  });
  return out;
}

const btn =
  'inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-lg px-2.5 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-40';

export default function Pagination({ page, pageSize, total, totalPages, onChange }) {
  if (total === 0) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  return (
    <nav className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 sm:flex-row sm:px-6" aria-label="Pagination">
      <p className="text-sm text-slate-500">
        Showing <span className="font-medium text-slate-800">{start}–{end}</span> of{' '}
        <span className="font-medium text-slate-800">{total}</span> customers
      </p>
      {totalPages > 1 && (
        <div className="flex items-center gap-1">
          <button type="button" className={`${btn} text-slate-600 hover:bg-slate-100`} disabled={page <= 1} onClick={() => onChange(page - 1)}>
            <ChevronLeft className="size-4" aria-hidden="true" /> <span className="hidden sm:inline">Prev</span>
          </button>
          <span className="px-2 text-sm text-slate-600 sm:hidden">
            Page {page} of {totalPages}
          </span>
          <span className="hidden items-center gap-1 sm:flex">
            {pageList(page, totalPages).map((p) =>
              typeof p === 'string' ? (
                <span key={p} className="px-1 text-slate-400">…</span>
              ) : (
                <button
                  key={p}
                  type="button"
                  onClick={() => onChange(p)}
                  aria-current={p === page ? 'page' : undefined}
                  className={`${btn} ${p === page ? 'bg-teal-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                  {p}
                </button>
              ),
            )}
          </span>
          <button type="button" className={`${btn} text-slate-600 hover:bg-slate-100`} disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
            <span className="hidden sm:inline">Next</span> <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </nav>
  );
}
