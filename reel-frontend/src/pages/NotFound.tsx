import { Link } from 'react-router-dom';
import RedNoirBackground from '@/components/common/RedNoirBackground';
import { paths } from '@/routes/paths';

/** 404 — unknown route. */
export default function NotFound() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <RedNoirBackground />
      <p className="wordmark-ghost pointer-events-none absolute select-none font-display text-[34vw] leading-none">
        404
      </p>
      <div className="relative">
        <p className="eyebrow mb-3">Lost the reel</p>
        <h1 className="font-display text-5xl font-extrabold tracking-tightest text-white sm:text-6xl">
          Page not found
        </h1>
        <p className="mt-4 text-white/50">The page you’re looking for doesn’t exist.</p>
        <Link
          to={paths.home}
          className="mt-8 inline-block rounded-full bg-reel-red px-6 py-2.5 text-sm font-medium text-white shadow-glow-sm transition-colors hover:bg-reel-red-soft"
        >
          Back to Home
        </Link>
      </div>
    </div>
  );
}
