import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import RedNoirBackground from '@/components/common/RedNoirBackground';

/**
 * Centered auth card over the shared red-noir backdrop, framed with red
 * "focus-corner" ticks for a cinematic viewfinder feel. Hosts every auth flow.
 */
export default function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <RedNoirBackground />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative w-full max-w-md"
      >
        {/* focus-corner ticks */}
        <Corner className="left-0 top-0 border-l-2 border-t-2" />
        <Corner className="right-0 top-0 border-r-2 border-t-2" />
        <Corner className="bottom-0 left-0 border-b-2 border-l-2" />
        <Corner className="bottom-0 right-0 border-b-2 border-r-2" />

        <div className="glass rounded-2xl p-8 sm:p-9">
          <div className="mb-7 text-center">
            <div className="mb-5 inline-flex items-center gap-1 font-display text-2xl font-extrabold tracking-tightest text-white">
              RE<span className="text-reel-red">E</span>L
            </div>
            <h1 className="text-2xl font-extrabold text-white">{title}</h1>
            {subtitle && <p className="mt-2 text-sm text-white/50">{subtitle}</p>}
          </div>

          {children}

          {footer && <div className="mt-6 text-center text-sm text-white/50">{footer}</div>}
        </div>
      </motion.div>
    </div>
  );
}

function Corner({ className }: { className: string }) {
  return <span className={`pointer-events-none absolute h-5 w-5 border-reel-red/70 ${className}`} />;
}
