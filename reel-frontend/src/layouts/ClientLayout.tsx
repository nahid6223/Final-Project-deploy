import { useOutlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence } from 'framer-motion';
import RedNoirBackground from '@/components/common/RedNoirBackground';
import RouteErrorBoundary from '@/components/common/RouteErrorBoundary';
import Footer from '@/components/common/Footer';
import UserMenu from '@/components/common/UserMenu';
import PageTransition from '@/components/common/PageTransition';
import { ContentModalProvider } from '@/components/content/ContentModalContext';
import NavSearch from '@/features/search/NavSearch';
import NotificationBell from '@/features/notifications/NotificationBell';
import TokenBadge from '@/features/store/TokenBadge';
import StreakBadge from '@/features/streak/StreakBadge';
import ChatWidget from '@/features/chat/ChatWidget';
import { GlassNavbar, ShinyButton } from '@/components/ui';
import type { NavItem } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { questsService, QUESTS_CLAIMABLE_KEY } from '@/api/services';
import { paths } from '@/routes/paths';

const NAV: NavItem[] = [
  { key: paths.home, label: 'Home' },
  { key: paths.discover, label: 'Discover' },
  { key: paths.map, label: 'Map' },
  { key: paths.duel, label: 'Duel' },
  { key: paths.groups, label: 'Groups' },
  { key: paths.channels, label: 'Channels' },
  { key: paths.tasks, label: 'Tasks' },
  { key: paths.store, label: 'Store' },
  { key: paths.pricing, label: 'Pricing' },
];

/** The primary client shell: shared backdrop, floating pill navbar, animated
 *  page transitions, and footer — wrapping all client routes. */
export default function ClientLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const outlet = useOutlet();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  // Lightweight "does the user have a reward to claim?" signal → red dot on the Tasks nav item.
  // Shares the ['quests'] cache prefix, so any claim/quest-advancing action refreshes it automatically.
  const { data: claimable } = useQuery({
    queryKey: QUESTS_CLAIMABLE_KEY,
    queryFn: questsService.claimable,
    enabled: isAuthenticated,
    staleTime: 60_000,
  });
  const items = NAV.map((n) =>
    n.key === paths.tasks ? { ...n, dot: isAuthenticated && !!claimable?.hasClaimable } : n,
  );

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
          items={items}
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
                  <TokenBadge />
                  <NotificationBell />
                  <UserMenu />
                  <StreakBadge />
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
            {/* useOutlet() (not <Outlet/>) resolves the route to a concrete element here in the
                parent render. Under AnimatePresence mode="wait" the exiting wrapper then keeps the
                OLD element while the entering one gets the NEW element — a clean exit→enter
                handshake. Rendering <Outlet/> directly makes both wrappers read the *current*
                route from context, which drops the enter animation and leaves the new page stuck
                at initial opacity:0 (blank content, navbar still shown) until a refresh. */}
            <PageTransition key={location.pathname}>
              {/* Scoped boundary: a page crash shows a recoverable fallback in the content
                  area (navbar stays), instead of a silent blank. Resets on route change. */}
              <RouteErrorBoundary resetKey={location.pathname}>{outlet}</RouteErrorBoundary>
            </PageTransition>
          </AnimatePresence>
        </main>

        <Footer />

        {/* AI assistant — mounted once here so its conversation persists across route changes
            (resets only on full page reload). Authenticated users only (the endpoint requires auth). */}
        {isAuthenticated && <ChatWidget />}
      </ContentModalProvider>
    </div>
  );
}
