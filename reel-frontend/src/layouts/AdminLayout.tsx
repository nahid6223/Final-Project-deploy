import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { paths } from '@/routes/paths';
import { cn } from '@/utils/cn';

// `adminOnly` items are hidden from Moderators, who may only use User Management.
const NAV = [
  { to: paths.admin, label: 'Dashboard', end: true, adminOnly: true },
  { to: paths.adminFilms, label: 'Films', adminOnly: true },
  { to: paths.adminSeries, label: 'Series', adminOnly: true },
  { to: paths.adminActors, label: 'Actors', adminOnly: true },
  { to: paths.adminStore, label: 'Store Items', adminOnly: true },
  { to: paths.adminTournaments, label: 'Tournaments', adminOnly: true },
  { to: paths.adminUsers, label: 'Users' },
  { to: paths.adminChannels, label: 'Channels' },
];

/**
 * Admin shell: fixed sidebar + content area. Intentionally a clean, professional
 * dark dashboard (lower visual priority than the client side), not full red-noir.
 */
export default function AdminLayout() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const nav = NAV.filter((item) => isAdmin || !item.adminOnly);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-noir-100 text-white/85">
      {/* Mobile overlay behind the drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setSidebarOpen(false)} aria-hidden />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-60 flex-col border-r border-white/10 bg-noir-200 transition-transform duration-200 lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-center gap-2 px-5 py-5">
          <span className="font-display text-lg font-extrabold tracking-tightest text-white">
            RE<span className="text-reel-red">E</span>L
          </span>
          <span className="rounded-md bg-reel-red/15 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-reel-red">
            Admin
          </span>
        </div>

        <nav className="flex-1 space-y-0.5 px-3 py-2">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                cn(
                  'block rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-reel-red/15 text-white ring-1 ring-reel-red/40'
                    : 'text-white/55 hover:bg-white/5 hover:text-white',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-white/10 p-3">
          <button
            onClick={() => navigate(paths.home)}
            className="mb-1 block w-full rounded-lg px-3 py-2 text-left text-sm text-white/55 transition-colors hover:bg-white/5 hover:text-white"
          >
            ← Back to site
          </button>
          <button
            onClick={() => {
              logout();
              navigate(paths.login);
            }}
            className="block w-full rounded-lg px-3 py-2 text-left text-sm text-reel-red-soft transition-colors hover:bg-reel-red/10"
          >
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-h-screen flex-1 flex-col lg:pl-60">
        <header className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen((o) => !o)}
              aria-label="Toggle menu"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-white/70 transition-colors hover:bg-white/5 hover:text-white lg:hidden"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M3 6h18M3 12h18M3 18h18" />
              </svg>
            </button>
            <h1 className="text-sm font-medium text-white/70">Admin Console</h1>
          </div>
          <button
            type="button"
            onClick={() => navigate(paths.home)}
            title="Back to site"
            aria-label="Back to site"
            className="flex items-center gap-2 rounded-full px-1 py-1 text-sm text-white/50 transition-colors hover:text-white"
          >
            <span className="hidden sm:inline">{user?.username}</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-red-sheen text-xs font-bold text-white">
              {(user?.username || '?').charAt(0).toUpperCase()}
            </span>
          </button>
        </header>
        <main className="flex-1 p-4 sm:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
