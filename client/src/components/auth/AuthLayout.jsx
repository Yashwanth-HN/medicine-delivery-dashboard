import { ClipboardCheck, ShieldCheck, Truck } from 'lucide-react';
import { Logo } from '../ui/Logo.jsx';

const POINTS = [
  { icon: Truck, title: 'Track every delivery', text: 'See pending, delivered and cancelled orders at a glance.' },
  { icon: ClipboardCheck, title: 'Know your customers', text: 'Order history and contact details one click away.' },
  { icon: ShieldCheck, title: 'Secure staff access', text: 'Encrypted passwords and expiring sessions.' },
];

/** Split screen on laptops (brand panel + form); just the form on phones. */
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-teal-700 via-teal-600 to-emerald-500 p-12 text-white lg:flex lg:flex-col">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-white/10 blur-2xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -left-16 size-96 rounded-full bg-emerald-300/20 blur-3xl" />
        <Logo light />
        <div className="relative my-auto max-w-md">
          <h2 className="text-4xl font-bold leading-tight tracking-tight">Every prescription,<br />on time.</h2>
          <p className="mt-4 text-lg text-teal-50/90">
            The internal dashboard for our pharmacy and delivery team.
          </p>
          <ul className="mt-10 space-y-6">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/15 ring-1 ring-white/25">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-sm text-teal-50/80">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-teal-50/70">Staff use only · Demo data</p>
      </aside>

      <main className="flex flex-col justify-center px-4 py-10 sm:px-8">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
          <p className="mt-2 text-slate-500">{subtitle}</p>
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-center text-sm text-slate-600">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
