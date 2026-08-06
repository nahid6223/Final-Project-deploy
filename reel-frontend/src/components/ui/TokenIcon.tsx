/** The REEL token/coin glyph (currency mark). Shared by the Store and the navbar balance badge. */
export default function TokenIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <circle cx="12" cy="12" r="9" className="fill-current opacity-20" />
      <circle cx="12" cy="12" r="9" className="fill-none stroke-current" strokeWidth="1.5" />
      <path d="M12 7v10M9.5 9.2c0-1.2 1-1.9 2.5-1.9s2.5.8 2.5 1.9c0 2.6-5 1.6-5 4.4 0 1.2 1 2 2.5 2s2.5-.8 2.5-2" className="fill-none stroke-current" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
