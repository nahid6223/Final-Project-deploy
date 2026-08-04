import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** When this value changes (e.g. the route pathname), the boundary clears its error. */
  resetKey?: unknown;
}
interface State {
  hasError: boolean;
  message?: string;
}

/**
 * Error boundary scoped to the route content area — it sits BELOW the navbar, so a crash in a
 * page renders a recoverable fallback in the content area instead of a silent blank, while the
 * shell (navbar, background, footer) stays usable. Errors are logged so they surface in the
 * console. Auto-resets when the route changes (resetKey) and offers a manual retry, so a bad
 * render no longer requires a full-page refresh to recover.
 */
export default class RouteErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // eslint-disable-next-line no-console
    console.error('[REEL] Route render error:', error, info.componentStack);
  }

  componentDidUpdate(prev: Props) {
    // Navigating to another route clears a stale error automatically.
    if (this.state.hasError && prev.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, message: undefined });
    }
  }

  private reset = () => this.setState({ hasError: false, message: undefined });

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
        <span className="font-display text-6xl font-extrabold text-white/10">REEL</span>
        <h2 className="text-xl font-bold text-white">This page hit a snag.</h2>
        <p className="max-w-md text-sm text-white/50">
          {this.state.message ?? 'An unexpected error occurred while rendering this page.'}
        </p>
        <div className="mt-1 flex gap-2">
          <button
            onClick={this.reset}
            className="rounded-full bg-reel-red px-5 py-2 text-sm font-medium text-white shadow-glow-sm transition-colors hover:bg-reel-red-soft"
          >
            Try again
          </button>
          <button
            onClick={() => window.location.reload()}
            className="rounded-full bg-white/10 px-5 py-2 text-sm font-medium text-white/80 transition-colors hover:bg-white/15"
          >
            Reload
          </button>
        </div>
      </div>
    );
  }
}
