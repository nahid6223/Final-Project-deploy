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
  { to: paths.adminCategories, label: 'Categories', adminOnly: true },
  { to: paths.adminCountries, label: 'Countries', adminOnly: true },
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

  return (
    <div className="flex min-h-screen bg-noir-100 text-white/85">
      <aside className="fixed inset-y-0 left-0 flex w-60 flex-col border-r border-white/10 bg-noir-200">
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

      <div className="flex min-h-screen flex-1 flex-col pl-60">
        <header className="flex items-center justify-between border-b border-white/10 px-8 py-4">
          <h1 className="text-sm font-medium text-white/70">Admin Console</h1>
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
        <main className="flex-1 p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
