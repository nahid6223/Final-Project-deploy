import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import RedNoirBackground from '@/components/common/RedNoirBackground';
import Footer from '@/components/common/Footer';
import UserMenu from '@/components/common/UserMenu';
import PageTransition from '@/components/common/PageTransition';
import { ContentModalProvider } from '@/components/content/ContentModalContext';
import NavSearch from '@/features/search/NavSearch';
import { GlassNavbar, ShinyButton } from '@/components/ui';
import type { NavItem } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { paths } from '@/routes/paths';

const NAV: NavItem[] = [
  { key: paths.home, label: 'Home' },
  { key: paths.discover, label: 'Discover' },
  { key: paths.map, label: 'Map' },
  { key: paths.duel, label: 'Duel' },
  { key: paths.groups, label: 'Groups' },
  { key: paths.store, label: 'Store' },
];

/** The primary client shell: shared backdrop, floating pill navbar, animated
 *  page transitions, and footer — wrapping all client routes. */
export default function ClientLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  // active tab = the longest nav path that prefixes the current location
  const activeKey =
    NAV.map((n) => n.key)
      .filter((key) => (key === '/' ? location.pathname === '/' : location.pathname.startsWith(key)))
      .sort((a, b) => b.length - a.length)[0] ?? '';

  return (
    <div className="relative min-h-screen">
      <RedNoirBackground />

      {/* Provider wraps the navbar too, so the quick-search dropdown can open modals. */}
      <ContentModalProvider>
        <GlassNavbar
          items={NAV}
          activeKey={activeKey}
          onSelect={(key) => navigate(key)}
          brand={
            <button
              onClick={() => navigate(paths.home)}
              className="font-display text-lg font-extrabold tracking-tightest text-white"
            >
              RE<span className="text-reel-red">E</span>L
            </button>
          }
          right={
            <div className="flex items-center gap-1.5">
              <NavSearch />
              {isAuthenticated ? (
                <>
                  <IconButton label="Notifications" onClick={() => navigate(paths.notifications)}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 01-3.4 0" />
                    </svg>
                  </IconButton>
                  <UserMenu />
                </>
              ) : (
                <ShinyButton size="sm" onClick={() => navigate(paths.login)}>
                  Sign In
                </ShinyButton>
              )}
            </div>
          }
        />

        <main className="pt-28">
          <AnimatePresence mode="wait">
            <PageTransition key={location.pathname}>
              <Outlet />
            </PageTransition>
          </AnimatePresence>
        </main>

        <Footer />
      </ContentModalProvider>
    </div>
  );
}

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="flex h-9 w-9 items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/5 hover:text-white"
    >
      {children}
    </button>
  );
}
