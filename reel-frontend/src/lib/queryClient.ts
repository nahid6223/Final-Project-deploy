import { QueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';

/**
 * Shared TanStack Query client. Owns all server data/caching. 401/403 are handled
 * globally by the Axios interceptor, so we don't retry those here.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        const status = error instanceof AxiosError ? error.response?.status : undefined;
        if (status && [400, 401, 403, 404].includes(status)) return false;
        return failureCount < 2;
      },
    },
    mutations: { retry: 0 },
  },
});
