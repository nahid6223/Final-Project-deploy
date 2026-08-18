import { cn } from '@/utils/cn';

const BOX = { xs: 'h-7 w-7', sm: 'h-9 w-9', md: 'h-11 w-11' } as const;

/**
 * A generic seated-person silhouette used for occupants in the CinemaHall seat overlay — the SAME
 * figure for everyone (privacy-friendly + reads clearly at small sizes over the photo), instead of
 * real profile photos. The crimson ring/glow is applied by the caller. This is intentionally NOT
 * the shared Avatar component: chat / profile / navbar still show real photos.
 */
export default function SeatSilhouette({ size = 'sm' }: { size?: keyof typeof BOX }) {
  return (
    <div className={cn('flex items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-reel-red to-red-900 ring-1 ring-white/10', BOX[size])}>
      <svg viewBox="0 0 24 24" className="h-[78%] w-[78%] text-white/90" fill="currentColor" aria-hidden>
        {/* head + shoulders — a plain seated figure */}
        <circle cx="12" cy="8" r="3.6" />
        <path d="M5.4 20.5c0-3.8 2.95-6.6 6.6-6.6s6.6 2.8 6.6 6.6c0 .3-.2.5-.5.5H5.9a.5.5 0 0 1-.5-.5z" />
      </svg>
    </div>
  );
}
