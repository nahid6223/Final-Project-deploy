import { cn } from '@/utils/cn';
import { SubscriptionTier, tierBadgeLabel } from '@/types/enums';

/** Small gold "PRO" / "PRO PLUS" badge next to a username. Renders nothing for
 *  Standard. Mirrors the Owner/Moderator role-badge style used in Groups. */
export default function TierBadge({ tier, className }: { tier?: SubscriptionTier | null; className?: string }) {
  const label = tier == null ? null : tierBadgeLabel(tier);
  if (!label) return null;
  return (
    <span
      className={cn(
        'inline-block rounded-full bg-amber-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300 ring-1 ring-amber-400/30',
        className,
      )}
    >
      {label}
    </span>
  );
}
