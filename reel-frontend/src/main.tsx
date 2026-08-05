import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import App from './App';
import { queryClient } from './lib/queryClient';
import { useAuthStore } from './store/authStore';
import { getToken } from './api/tokenStorage';
import { authService } from './api/services';
import './styles/index.css';

// Rehydrate the auth session before first paint. The access token is short-lived (15 min),
// so a returning user's stored token is often expired — but they may still hold a valid
// 7-day refresh cookie. If so, swap it for a fresh access token silently before rendering
// (only when a token previously existed, so first-time visitors don't pay a wasted request).
async function bootstrapAuth(): Promise<void> {
  const hadToken = getToken() != null;
  useAuthStore.getState().hydrate();

  if (useAuthStore.getState().isAuthenticated || !hadToken) return;

  try {
    const auth = await authService.refresh();
    useAuthStore.getState().setSession(auth);
  } catch {
    /* refresh cookie missing / expired / revoked — remain logged out */
  }
}

void bootstrapAuth().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </StrictMode>,
  );
});
