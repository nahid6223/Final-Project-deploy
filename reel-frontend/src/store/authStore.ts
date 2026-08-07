import { create } from 'zustand';
import type { AppRole } from '@/types/enums';
import type { AuthResponse } from '@/types/api';
import { getToken, setToken, clearToken } from '@/api/tokenStorage';
import { getClaims, isTokenExpired } from '@/utils/token';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  /** The user's avatar URL. Not carried by the JWT/login response — it's synced in
   *  from the ['me'] profile query (see UserMenu) and updated on avatar upload. */
  profilePictureUrl?: string | null;
}

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  roles: AppRole[];
  isAuthenticated: boolean;
  /** Persist a fresh login/session (from AuthResponse + token claims). */
  setSession: (auth: AuthResponse) => void;
  /** Update just the avatar URL on the current user (e.g. after an avatar upload, or
   *  synced from the ['me'] query). No-ops when unauthenticated or unchanged. */
  setAvatar: (url: string | null) => void;
  /** Clear everything (logout / 401). */
  logout: () => void;
  /** Rehydrate from a persisted token on app boot. */
  hydrate: () => void;
  hasRole: (role: AppRole) => boolean;
}

function sessionFromToken(token: string): Pick<AuthState, 'token' | 'user' | 'roles' | 'isAuthenticated'> | null {
  const claims = getClaims(token);
  if (!claims?.userId) return null;
  return {
    token,
    user: { id: claims.userId, username: claims.username ?? '', email: claims.email ?? '' },
    roles: claims.roles,
    isAuthenticated: true,
  };
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  user: null,
  roles: [],
  isAuthenticated: false,

  setSession: (auth) => {
    setToken(auth.accessToken);
    const claims = getClaims(auth.accessToken);
    set({
      token: auth.accessToken,
      // prefer explicit AuthResponse fields; fall back to token claims. Preserve any
      // already-synced avatar (login/refresh don't carry it) so a silent token refresh
      // doesn't flash the navbar back to the initials fallback.
      user: {
        id: auth.userId,
        username: auth.username,
        email: auth.email,
        profilePictureUrl: get().user?.profilePictureUrl ?? null,
      },
      roles: claims?.roles ?? [],
      isAuthenticated: true,
    });
  },

  setAvatar: (url) => {
    const u = get().user;
    if (u && u.profilePictureUrl !== url) set({ user: { ...u, profilePictureUrl: url } });
  },

  logout: () => {
    clearToken();
    set({ token: null, user: null, roles: [], isAuthenticated: false });
  },

  hydrate: () => {
    const token = getToken();
    if (!token || isTokenExpired(token)) {
      clearToken();
      set({ token: null, user: null, roles: [], isAuthenticated: false });
      return;
    }
    const session = sessionFromToken(token);
    if (session) set(session);
    else {
      clearToken();
      set({ token: null, user: null, roles: [], isAuthenticated: false });
    }
  },

  hasRole: (role) => get().roles.includes(role),
}));

/** Non-hook access for modules outside React (e.g. the Axios interceptor). */
export const authActions = {
  setSession: (auth: AuthResponse) => useAuthStore.getState().setSession(auth),
  logout: () => useAuthStore.getState().logout(),
  getToken: () => useAuthStore.getState().token,
  isAdmin: () => useAuthStore.getState().roles.includes('Admin'),
  getUserId: () => useAuthStore.getState().user?.id ?? null,
};
