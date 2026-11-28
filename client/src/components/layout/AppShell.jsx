import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { ClipboardList, FileText, LayoutDashboard, LogOut, Menu, Package, Settings, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useEscapeKey, useLockBodyScroll } from '../../hooks/ui.js';
import { avatarColor, initials } from '../../lib/format.js';
import { Logo } from '../ui/Logo.jsx';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { label: 'Orders', icon: ClipboardList, soon: true },
  { label: 'Prescriptions', icon: FileText, soon: true },
  { label: 'Inventory', icon: Package, soon: true },
  { label: 'Settings', icon: Settings, soon: true },
];

function SidebarContent({ onNavigate }) {
  const { user, logout } = useAuth();
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center px-5">
        <Logo />
      </div>
      <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Main">
        <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Menu</p>
        {NAV.map(({ to, label, icon: Icon, soon }) =>
          soon ? (
            <span key={label} className="flex cursor-not-allowed items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-400" aria-disabled="true">
              <Icon className="size-5" aria-hidden="true" />
              {label}
              <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">Soon</span>
            </span>
          ) : (
            <NavLink
              key={label}
              to={to}
              onClick={onNavigate}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive ? 'bg-teal-50 text-teal-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              <Icon className="size-5" aria-hidden="true" />
              {label}
            </NavLink>
          ),
        )}
      </nav>
      <div className="border-t border-slate-200 p-3">
        <div className="flex items-center gap-3 rounded-lg p-2">
          <span className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold ${avatarColor(user?.id)}`}>
            {initials(user?.name)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-slate-900">{user?.name}</span>
            <span className="block truncate text-xs text-slate-500">{user?.email}</span>
          </span>
          <button
            type="button"
            onClick={logout}
            className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="size-[18px]" />
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Laptop: fixed sidebar on the left.
 * Below lg: the sidebar becomes a slide-in drawer opened from the top bar.
 */
export default function AppShell({ children }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const location = useLocation();
  const menuButton = useRef(null);

  useLockBodyScroll(open);
  useEscapeKey(open, close);
  useEffect(close, [location.pathname, close]);
  // Close the drawer if the window grows to laptop width while it's open.
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e) => e.matches && setOpen(false);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return (
    <div className="min-h-dvh">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile drawer */}
      <div className={`fixed inset-0 z-40 lg:hidden ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
        <div
          className={`absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] transition-opacity ${open ? 'opacity-100' : 'opacity-0'}`}
          onClick={close}
        />
        <aside
          className={`absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-white shadow-xl transition-transform duration-200 ${open ? 'translate-x-0' : '-translate-x-full'}`}
          role="dialog"
          aria-modal="true"
          aria-label="Navigation"
          inert={!open}
        >
          <button
            type="button"
            onClick={() => { close(); menuButton.current?.focus(); }}
            className="absolute right-3 top-3.5 grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
            aria-label="Close menu"
          >
            <X className="size-5" />
          </button>
          <SidebarContent onNavigate={close} />
        </aside>
      </div>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/85 px-4 backdrop-blur sm:px-6 lg:hidden">
          <button
            ref={menuButton}
            type="button"
            onClick={() => setOpen(true)}
            className="-ml-1.5 grid size-10 place-items-center rounded-lg text-slate-600 hover:bg-slate-100"
            aria-label="Open menu"
            aria-expanded={open}
          >
            <Menu className="size-6" />
          </button>
          <Logo />
        </header>
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
