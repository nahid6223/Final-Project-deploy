import { useEffect, useState } from 'react';
import { BrowserRouter } from 'react-router-dom';
import ErrorBoundary from '@/components/common/ErrorBoundary';
import ToastHost from '@/components/common/ToastHost';
import IntroAnimation from '@/components/common/IntroAnimation';
import AppRoutes from '@/routes/AppRoutes';

// Per-session (per-tab) flag: the cinematic intro plays once at the start of each new
// tab/browser session — a refresh in the same tab won't replay it, but a new tab or a
// fresh session (after closing/reopening) will. sessionStorage (not local) so it's scoped
// to the tab session and cleared when the session ends. Wrapped in try/catch — private-mode
// or blocked storage just falls back to "not seen" (play it) rather than throwing.
const INTRO_SEEN_KEY = 'reel_intro_seen';
function hasSeenIntro(): boolean {
  try {
    return sessionStorage.getItem(INTRO_SEEN_KEY) === 'true';
  } catch {
    return false;
  }
}
function markIntroSeen(): void {
  try {
    sessionStorage.setItem(INTRO_SEEN_KEY, 'true');
  } catch {
    /* storage unavailable — intro will simply play again next time */
  }
}

/**
 * App root: router + global chrome. QueryClientProvider and auth hydration live
 * in main.tsx (they must wrap this).
 */
export default function App() {
  // Cinematic intro plays over the app once at the START of each tab/browser session,
  // then unmounts. Computed before first paint from the session flag, so within-session
  // reloads mount the app directly with no intro (and no black-overlay flash); a new tab
  // or fresh session plays it again. The app/router mounts underneath immediately — the
  // intro never gates data load.
  const [showIntro, setShowIntro] = useState(() => !hasSeenIntro());

  // Mark it seen as soon as the intro starts (not on completion) so an immediate
  // mid-animation refresh won't replay it.
  useEffect(() => {
    if (showIntro) markIntroSeen();
  }, [showIntro]);

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
      <ToastHost />
      {showIntro && <IntroAnimation onDone={() => setShowIntro(false)} />}
    </ErrorBoundary>
  );
}
