import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import type { AppRole } from '@/types/enums';
import { paths } from './paths';
import Forbidden from '@/pages/Forbidden';

/**
 * Gate for role-restricted routes (Admin panel). Unauthenticated → /login;
 * authenticated-but-wrong-role → a 403 page. The backend also enforces
 * [Authorize(Roles=...)] on these write endpoints, so a real 403 can still occur.
 */
export default function RoleRoute({ role }: { role: AppRole | AppRole[] }) {
  const { isAuthenticated, roles } = useAuthStore();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to={paths.login} state={{ from: location.pathname + location.search }} replace />;
  }
  // Allow the route if the user holds ANY of the accepted roles.
  const allowed = Array.isArray(role) ? role : [role];
  if (!allowed.some((r) => roles.includes(r))) {
    return <Forbidden />;
  }
  return <Outlet />;
}
