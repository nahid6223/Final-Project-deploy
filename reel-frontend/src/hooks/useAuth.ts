import { useMutation } from '@tanstack/react-query';
import { authService } from '@/api/services';
import { useAuthStore } from '@/store/authStore';
import { queryClient } from '@/lib/queryClient';
import { extractApiError } from '@/api/axiosConfig';
import type {
  LoginDto,
  RegisterDto,
  ConfirmEmailDto,
  ForgotPasswordDto,
  ResetPasswordDto,
} from '@/types/api';

/**
 * Central auth hook: exposes session state and the auth mutations. Login writes
 * the session (token + claims) into the auth store and clears cached queries so
 * data refetches under the new identity. Logout tears the session down.
 *
 * SignalR connect/disconnect will hook into login/logout here once that module lands.
 */
export function useAuth() {
  const { user, roles, isAuthenticated, setSession, logout: storeLogout } = useAuthStore();

  const login = useMutation({
    mutationFn: (dto: LoginDto) => authService.login(dto),
    onSuccess: (auth) => {
      setSession(auth);
      queryClient.clear();
    },
  });

  const register = useMutation({
    mutationFn: (dto: RegisterDto) => authService.register(dto),
  });

  const confirmEmail = useMutation({
    mutationFn: (dto: ConfirmEmailDto) => authService.confirmEmail(dto),
  });

  const forgotPassword = useMutation({
    mutationFn: (dto: ForgotPasswordDto) => authService.forgotPassword(dto),
  });

  const resetPassword = useMutation({
    mutationFn: (dto: ResetPasswordDto) => authService.resetPassword(dto),
  });

  const logout = () => {
    // Revoke the refresh token server-side (best-effort — never block local logout on it),
    // then tear down local session state.
    authService.logout().catch(() => {
      /* already-expired / offline: cookie is cleared by the backend regardless; ignore */
    });
    storeLogout();
    queryClient.clear();
    // TODO: signalrService.disconnect() once the notifications module lands
  };

  return {
    user,
    roles,
    isAuthenticated,
    isAdmin: roles.includes('Admin'),
    login,
    register,
    confirmEmail,
    forgotPassword,
    resetPassword,
    logout,
  };
}

/** Convert a mutation error into a display string via the backend's message. */
export function authErrorMessage(error: unknown): string | undefined {
  if (!error) return undefined;
  return extractApiError(error).message ?? 'Something went wrong. Please try again.';
}
