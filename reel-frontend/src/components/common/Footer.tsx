import { Link } from 'react-router-dom';
import { paths } from '@/routes/paths';

/** App footer with the oversized ultra-low-opacity outlined REEL wordmark. */
export default function Footer() {
  return (
    <footer className="relative mt-24 overflow-hidden border-t border-white/5">
      <div className="mx-auto max-w-6xl px-6 pb-10 pt-14">
        <div className="relative z-10 flex flex-col items-start justify-between gap-8 sm:flex-row">
          <div>
            <div className="font-display text-xl font-extrabold tracking-tightest text-white">
              RE<span className="text-reel-red">E</span>L
            </div>
            <p className="mt-2 max-w-xs text-sm text-white/40">
              A cinematic streaming platform — films, series, duels & a world to unlock.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-x-12 gap-y-2 text-sm sm:grid-cols-3">
            <FooterLink to={paths.discover}>Discover</FooterLink>
            <FooterLink to={paths.map}>Map</FooterLink>
            <FooterLink to={paths.duel}>Duels</FooterLink>
            <FooterLink to={paths.pricing}>Pricing</FooterLink>
            <FooterLink to={paths.store}>Store</FooterLink>
            <FooterLink to={paths.groups}>Groups</FooterLink>
          </div>
        </div>
        <p className="relative z-10 mt-12 text-xs text-white/25">© {new Date().getFullYear()} REEL. All rights reserved.</p>
      </div>

      {/* ghost wordmark */}
      <p className="wordmark-ghost pointer-events-none absolute -bottom-6 left-0 w-full select-none text-center font-display text-[24vw]">
        REEL
      </p>
    </footer>
  );
}

function FooterLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link to={to} className="text-white/50 transition-colors hover:text-reel-red-soft">
      {children}
    </Link>
  );
}
