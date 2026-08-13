import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';
import { frameStyle } from '@/features/profile/frameStyles';

/**
 * Renders avatar content inside an equipped ProfileFrame — the single source of truth for how a
 * frame looks, shared by the profile header, the Store preview and the edit modal. Simple frames are a
 * box-shadow ring; premium frames add a spinning gradient ring or a square shape (frameStyles.ts).
 *
 * `sizeClass` sets the avatar box (e.g. "h-24 w-24 sm:h-28 sm:w-28"); `children` is the avatar's inner
 * content (initial underlay + <img>). `accessory` shows an equipped-accessory badge in the corner.
 */
export default function FramedAvatar({
  frameName,
  sizeClass,
  children,
  className,
  accessory,
}: {
  frameName?: string | null;
  sizeClass: string;
  children: ReactNode;
  className?: string;
  /** Equipped Accessory art — shown as a small badge overlapping the avatar's bottom-right corner. */
  accessory?: ReactNode;
}) {
  const f = frameStyle(frameName);
  const shape = f.square ? 'rounded-2xl' : 'rounded-full';

  // A relative box that does NOT clip; the clipped avatar (with its ring) is an inset layer, so frame
  // decorations (gradient ring) and the accessory badge can extend beyond it.
  const avatarBox = (
    <div className={cn('relative shrink-0', sizeClass)}>
      {f.gradient && <div className={cn('absolute -inset-[3px] animate-spin-slow', shape, f.gradient)} aria-hidden />}
      <div className={cn('absolute inset-0 overflow-hidden bg-red-sheen', shape, !f.gradient && f.ring)}>{children}</div>
      {accessory && (
        <span className="absolute -bottom-0.5 -right-0.5 z-20 flex h-2/5 w-2/5 items-center justify-center overflow-hidden rounded-full border border-white/20 bg-noir-200 shadow-md">
          {accessory}
        </span>
      )}
    </div>
  );

  return className ? <div className={className}>{avatarBox}</div> : <>{avatarBox}</>;
}
