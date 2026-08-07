import { motion } from 'framer-motion';
import { cn } from '@/utils/cn';
import ShinyButton from './ShinyButton';

export interface PricingTier {
  name: string;
  price: string;
  period?: string;
  /** Small line under the price, e.g. "billed annually ($47.88/yr)". */
  priceNote?: string;
  tagline?: string;
  perks: string[];
  featured?: boolean;
  cta?: string;
}

/**
 * Subscription tier card. The featured tier (Pro) scales up with a red border,
 * glow and "Recommended" badge. Frontend-only — CTAs wire to a placeholder
 * action (no backend billing endpoint yet).
 */
export default function PricingCard({
  tier,
  onChoose,
}: {
  tier: PricingTier;
  onChoose?: (name: string) => void;
}) {
  const { name, price, period = '/mo', priceNote, tagline, perks, featured, cta = 'Choose Plan' } = tier;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.5 }}
      className={cn(
        'relative flex flex-col rounded-2xl border p-7',
        featured
          ? 'border-reel-red/60 bg-gradient-to-b from-ember-900/60 to-noir-100 shadow-glow-lg lg:scale-[1.05]'
          : 'border-white/10 bg-noir-100/70',
      )}
    >
      {featured && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-reel-red px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white shadow-glow">
          Recommended
        </span>
      )}

      <h3 className="font-display text-xl font-extrabold text-white">{name}</h3>
      {tagline && <p className="mt-1 text-sm text-white/50">{tagline}</p>}

      <div className="mt-5 flex items-end gap-1">
        <span className={cn('font-display text-5xl font-extrabold tracking-tightest', featured ? 'text-red-gradient' : 'text-white')}>
          {price}
        </span>
        <span className="mb-1.5 text-sm text-white/40">{period}</span>
      </div>
      {/* Reserve a line so cards stay the same height whether or not a note is shown. */}
      <p className="mt-1 h-4 text-xs text-white/45">{priceNote}</p>

      <ul className="mt-6 flex-1 space-y-3">
        {perks.map((perk) => (
          <li key={perk} className="flex items-start gap-2.5 text-sm text-white/70">
            <svg width="18" height="18" viewBox="0 0 24 24" className="mt-0.5 shrink-0 fill-reel-red">
              <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
            </svg>
            {perk}
          </li>
        ))}
      </ul>

      <div className="mt-7">
        <ShinyButton
          variant={featured ? 'shiny' : 'outline'}
          fullWidth
          onClick={() => onChoose?.(name)}
        >
          {cta}
        </ShinyButton>
      </div>
    </motion.div>
  );
}
