import type { ReactNode } from 'react';

/** A labelled row of filter pills. */
export default function FilterRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 font-mono text-[11px] uppercase tracking-widest text-white/35">{label}</span>
      {children}
    </div>
  );
}
