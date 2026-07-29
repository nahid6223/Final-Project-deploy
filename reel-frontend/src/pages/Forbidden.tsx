import { Link } from 'react-router-dom';
import RedNoirBackground from '@/components/common/RedNoirBackground';
import { paths } from '@/routes/paths';

/** 403 — shown when a signed-in user lacks the required role (e.g. Admin). */
export default function Forbidden() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <RedNoirBackground />
      <p className="eyebrow mb-3">Error 403</p>
      <h1 className="font-display text-6xl font-extrabold tracking-tightest text-white">Access denied</h1>
      <p className="mt-4 max-w-md text-white/50">
        You don’t have permission to view this area. Admin access is required.
      </p>
      <Link
        to={paths.home}
        className="mt-8 rounded-full bg-reel-red px-6 py-2.5 text-sm font-medium text-white shadow-glow-sm transition-colors hover:bg-reel-red-soft"
      >
        Back to Home
      </Link>
    </div>
  );
}
