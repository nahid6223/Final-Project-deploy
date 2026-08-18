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
import JoinInvitePage from '@/features/groups/JoinInvitePage';
import ChannelsPage from '@/features/channels/ChannelsPage';
import ChannelFeedPage from '@/features/channels/ChannelFeedPage';
import ProfilePage from '@/features/profile/ProfilePage';
import ReviewsPage from '@/features/profile/ReviewsPage';
import WatchlistPage from '@/features/watchlist/WatchlistPage';
import StorePage from '@/features/store/StorePage';
import TasksPage from '@/features/tasks/TasksPage';
import ListDetailPage from '@/features/lists/ListDetailPage';
import PricingPage from '@/features/pricing/PricingPage';
import SettingsPage from '@/features/settings/SettingsPage';
import WatchRoomPage from '@/features/watchRoom/WatchRoomPage';
import WatchRoomPreviewPage from '@/features/watchRoom/WatchRoomPreviewPage';
import AdminTournamentsPage from '@/features/admin/AdminTournamentsPage';
import AdminFilmsPage from '@/features/admin/AdminFilmsPage';
import AdminSeriesPage from '@/features/admin/AdminSeriesPage';
import AdminActorsPage from '@/features/admin/AdminActorsPage';
import AdminUsersPage from '@/features/admin/AdminUsersPage';
import AdminChannelsPage from '@/features/admin/AdminChannelsPage';
import AdminStorePage from '@/features/admin/AdminStorePage';
import ActorDetailPage from '@/features/actor/ActorDetailPage';
import { paths } from './paths';

const Showcase = lazy(() => import('@/pages/Showcase'));
// Lazy so recharts (only used here) stays out of the main bundle.
const AdminDashboardPage = lazy(() => import('@/features/admin/AdminDashboardPage'));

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
        <Route path={paths.userReviews()} element={<ReviewsPage />} />
        <Route path={paths.channels} element={<ChannelsPage />} />
        <Route path={paths.channel()} element={<ChannelFeedPage />} />
        <Route path={paths.pricing} element={<PricingPage />} />
        <Route path={paths.actor()} element={<ActorDetailPage />} />
        <Route path={paths.list()} element={<ListDetailPage />} />

        {/* protected */}
        <Route element={<ProtectedRoute />}>
          <Route path={paths.map} element={<MapPage />} />
          <Route path={paths.duel} element={<DuelPage />} />
          <Route path={paths.groups} element={<GroupsPage />} />
          <Route path={paths.groupInvite()} element={<JoinInvitePage />} />
          <Route path={paths.group()} element={<GroupDetailPage />} />
          <Route path={paths.streak} element={<Placeholder title="Streak" />} />
          <Route path={paths.store} element={<StorePage />} />
          <Route path={paths.tasks} element={<TasksPage />} />
          <Route path={paths.profile} element={<ProfilePage />} />
          <Route path={paths.reviews} element={<ReviewsPage />} />
          <Route path={paths.watchlist} element={<WatchlistPage />} />
          <Route path={paths.settings} element={<SettingsPage />} />
          <Route path={paths.watchRoomPreview()} element={<WatchRoomPreviewPage />} />
          <Route path={paths.watchRoom()} element={<WatchRoomPage />} />
        </Route>
      </Route>

      {/* --- Admin shell: Admin + Moderator (Moderators only reach User Management) --- */}
      <Route element={<RoleRoute role={['Admin', 'Moderator']} />}>
        <Route element={<AdminLayout />}>
          {/* User management + Channels — Admin + Moderator */}
          <Route path={paths.adminUsers} element={<AdminUsersPage />} />
          <Route path={paths.adminChannels} element={<AdminChannelsPage />} />

          {/* Everything else — Admin only */}
          <Route element={<RoleRoute role="Admin" />}>
            <Route path={paths.admin} element={<Suspense fallback={null}><AdminDashboardPage /></Suspense>} />
            <Route path={paths.adminFilms} element={<AdminFilmsPage />} />
            <Route path={paths.adminSeries} element={<AdminSeriesPage />} />
            <Route path={paths.adminActors} element={<AdminActorsPage />} />
            <Route path={paths.adminStore} element={<AdminStorePage />} />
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
