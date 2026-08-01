import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import ClientLayout from '@/layouts/ClientLayout';
import AdminLayout from '@/layouts/AdminLayout';
import ProtectedRoute from './ProtectedRoute';
import RoleRoute from './RoleRoute';
import PublicOnlyRoute from './PublicOnlyRoute';
import AuthPage from '@/pages/auth/AuthPage';
import Placeholder from '@/pages/Placeholder';
import NotFound from '@/pages/NotFound';
import HomePage from '@/features/home/HomePage';
import MapPage from '@/features/map/MapPage';
import DuelPage from '@/features/duel/DuelPage';
import DiscoverPage from '@/features/discover/DiscoverPage';
import GroupsPage from '@/features/groups/GroupsPage';
import GroupDetailPage from '@/features/groups/GroupDetailPage';
import ProfilePage from '@/features/profile/ProfilePage';
import WatchlistPage from '@/features/watchlist/WatchlistPage';
import SettingsPage from '@/features/settings/SettingsPage';
import AdminTournamentsPage from '@/features/admin/AdminTournamentsPage';
import AdminUsersPage from '@/features/admin/AdminUsersPage';
import ActorDetailPage from '@/features/actor/ActorDetailPage';
import { paths } from './paths';

const Showcase = lazy(() => import('@/pages/Showcase'));

export default function AppRoutes() {
  return (
    <Routes>
      {/* --- Auth (only when signed out) --- */}
      <Route element={<PublicOnlyRoute />}>
        <Route path={paths.login} element={<AuthPage mode="login" />} />
        <Route path={paths.register} element={<AuthPage mode="register" />} />
        <Route path={paths.confirmEmail} element={<AuthPage mode="confirm" />} />
        <Route path={paths.forgotPassword} element={<AuthPage mode="forgot" />} />
        <Route path={paths.resetPassword} element={<AuthPage mode="reset" />} />
      </Route>

      {/* --- Client shell --- */}
      <Route element={<ClientLayout />}>
        {/* public */}
        <Route index element={<HomePage />} />
        <Route path={paths.discover} element={<DiscoverPage />} />
        <Route path={paths.user()} element={<ProfilePage />} />
        <Route path={paths.pricing} element={<Placeholder title="Pricing" description="Three-tier plans (frontend-only)." />} />
        <Route path={paths.actor()} element={<ActorDetailPage />} />

        {/* protected */}
        <Route element={<ProtectedRoute />}>
          <Route path={paths.map} element={<MapPage />} />
          <Route path={paths.duel} element={<DuelPage />} />
          <Route path={paths.groups} element={<GroupsPage />} />
          <Route path={paths.group()} element={<GroupDetailPage />} />
          <Route path={paths.streak} element={<Placeholder title="Streak" />} />
          <Route path={paths.store} element={<Placeholder title="Store" />} />
          <Route path={paths.profile} element={<ProfilePage />} />
          <Route path={paths.reviews} element={<Placeholder title="Reviews" />} />
          <Route path={paths.watchlist} element={<WatchlistPage />} />
          <Route path={paths.notifications} element={<Placeholder title="Notifications" />} />
          <Route path={paths.settings} element={<SettingsPage />} />
        </Route>
      </Route>

      {/* --- Admin shell: Admin + Moderator (Moderators only reach User Management) --- */}
      <Route element={<RoleRoute role={['Admin', 'Moderator']} />}>
        <Route element={<AdminLayout />}>
          {/* User management — Admin + Moderator */}
          <Route path={paths.adminUsers} element={<AdminUsersPage />} />

          {/* Everything else — Admin only */}
          <Route element={<RoleRoute role="Admin" />}>
            <Route path={paths.admin} element={<Placeholder title="Dashboard" eyebrow="Admin" />} />
            <Route path={paths.adminFilms} element={<Placeholder title="Films" eyebrow="Admin" />} />
            <Route path={paths.adminSeries} element={<Placeholder title="Series" eyebrow="Admin" />} />
            <Route path={paths.adminActors} element={<Placeholder title="Actors" eyebrow="Admin" />} />
            <Route path={paths.adminCategories} element={<Placeholder title="Categories" eyebrow="Admin" />} />
            <Route path={paths.adminCountries} element={<Placeholder title="Countries" eyebrow="Admin" />} />
            <Route path={paths.adminStore} element={<Placeholder title="Store Items" eyebrow="Admin" />} />
            <Route path={paths.adminTournaments} element={<AdminTournamentsPage />} />
          </Route>
        </Route>
      </Route>

      {/* --- Dev: design-system reference --- */}
      <Route
        path={paths.showcase}
        element={
          <Suspense fallback={null}>
            <Showcase />
          </Suspense>
        }
      />

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
