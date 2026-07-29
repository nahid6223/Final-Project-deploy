import { motion } from 'framer-motion';

/**
 * In-layout placeholder for feature routes not yet built. Keeps the shell
 * navigable and on-brand while modules are implemented one at a time.
 */
export default function Placeholder({
  title,
  eyebrow = 'Module',
  description = 'This module is coming next in the build.',
}: {
  title: string;
  eyebrow?: string;
  description?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="mx-auto flex min-h-[70vh] max-w-3xl flex-col items-center justify-center px-6 text-center"
    >
      <p className="eyebrow mb-3">{eyebrow}</p>
      <h1 className="font-display text-5xl font-extrabold tracking-tightest text-white sm:text-6xl">{title}</h1>
      <p className="mt-4 max-w-md text-white/50">{description}</p>
      <div className="mt-8 flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-4 py-2">
        <span className="h-2 w-2 animate-pulse rounded-full bg-reel-red shadow-glow-sm" />
        <span className="font-mono text-xs uppercase tracking-widest text-white/40">In development</span>
      </div>
    </motion.div>
  );
}
