import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}
interface State {
  hasError: boolean;
  message?: string;
}

/** Top-level error boundary — keeps a crash contained to a branded fallback. */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // eslint-disable-next-line no-console
    console.error('[REEL] Uncaught error:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    if (this.props.fallback) return this.props.fallback;

    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-noir-0 px-6 text-center">
        <span className="font-display text-7xl font-extrabold text-white/10">REEL</span>
        <h1 className="text-2xl font-bold text-white">Something broke on the reel.</h1>
        <p className="max-w-md text-sm text-white/50">{this.state.message ?? 'An unexpected error occurred.'}</p>
        <button
          onClick={() => window.location.reload()}
          className="mt-2 rounded-full bg-reel-red px-6 py-2.5 text-sm font-medium text-white shadow-glow-sm transition-colors hover:bg-reel-red-soft"
        >
          Reload
        </button>
      </div>
    );
  }
}
