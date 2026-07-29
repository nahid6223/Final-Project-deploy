import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { paths } from './paths';

/** Keeps already-authenticated users out of the auth pages (login/register/…). */
export default function PublicOnlyRoute() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  if (isAuthenticated) {
    return <Navigate to={from ?? paths.home} replace />;
  }
  return <Outlet />;
}
