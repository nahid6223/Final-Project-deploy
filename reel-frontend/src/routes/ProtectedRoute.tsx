import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { paths } from './paths';

/**
 * Gate for authenticated-only client routes. Unauthenticated users are sent to
 * /login with the attempted path preserved so they return after signing in.
 * UX guard only — the backend is the real security boundary.
 */
export default function ProtectedRoute() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to={paths.login} state={{ from: location.pathname + location.search }} replace />;
  }
  return <Outlet />;
}
