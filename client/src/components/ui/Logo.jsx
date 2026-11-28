import { Pill } from 'lucide-react';

export function Logo({ light = false }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className={`grid size-9 place-items-center rounded-xl ${light ? 'bg-white/15 ring-1 ring-white/30' : 'bg-teal-600'}`}>
        <Pill className="size-5 -rotate-45 text-white" aria-hidden="true" />
      </span>
      <span className={`text-lg font-bold tracking-tight ${light ? 'text-white' : 'text-slate-900'}`}>
        Medi<span className={light ? 'text-teal-100' : 'text-teal-600'}>Dash</span>
      </span>
    </span>
  );
}
