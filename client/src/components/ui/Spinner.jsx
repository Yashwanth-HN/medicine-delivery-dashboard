import { LoaderCircle } from 'lucide-react';

export function Spinner({ className = 'size-4', label }) {
  return (
    <span role="status" className="inline-flex">
      <LoaderCircle className={`animate-spin ${className}`} aria-hidden="true" />
      {label && <span className="sr-only">{label}</span>}
    </span>
  );
}
