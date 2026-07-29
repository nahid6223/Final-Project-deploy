import { BrowserRouter } from 'react-router-dom';
import ErrorBoundary from '@/components/common/ErrorBoundary';
import ToastHost from '@/components/common/ToastHost';
import AppRoutes from '@/routes/AppRoutes';

/**
 * App root: router + global chrome. QueryClientProvider and auth hydration live
 * in main.tsx (they must wrap this).
 */
export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
      <ToastHost />
    </ErrorBoundary>
  );
}
