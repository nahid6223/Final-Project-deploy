import { forwardRef } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/utils/cn';

type Variant = 'shiny' | 'solid' | 'ghost' | 'outline';
type Size = 'sm' | 'md' | 'lg';

interface ShinyButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
  fullWidth?: boolean;
}

const sizes: Record<Size, string> = {
  sm: 'h-9 px-4 text-[13px]',
  md: 'h-11 px-6 text-sm',
  lg: 'h-14 px-8 text-base',
};

/**
 * Primary CTA. The signature "shiny" variant is a black pill wrapped in a
 * slowly rotating conic-gradient ring (red glow), matching the brief's animated
 * border effect. Other variants are quieter for secondary actions.
 */
const ShinyButton = forwardRef<HTMLButtonElement, ShinyButtonProps>(function ShinyButton(
  { variant = 'shiny', size = 'md', leftIcon, rightIcon, fullWidth, className, children, ...rest },
  ref,
) {
  const inner = (
    <span
      className={cn(
        'relative z-10 inline-flex items-center justify-center gap-2 rounded-full font-medium tracking-tight',
        sizes[size],
        fullWidth && 'w-full',
      )}
    >
      {leftIcon}
      {children}
      {rightIcon}
    </span>
  );

  if (variant === 'shiny') {
    return (
      <button
        ref={ref}
        className={cn(
          'group relative inline-flex overflow-hidden rounded-full p-[1.5px] outline-none',
          'transition-transform duration-200 active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none',
          fullWidth && 'w-full',
          className,
        )}
        {...rest}
      >
        {/* rotating conic gradient sheen — sized as a centered square (min 200%) so
            it always covers the pill's border as it spins; clipped by overflow-hidden */}
        <span className="pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[max(220%,220px)] -translate-x-1/2 -translate-y-1/2">
          <span
            className="block h-full w-full animate-spin-slow opacity-90"
            style={{
              background:
                'conic-gradient(from 0deg, transparent 0deg, #ef233c 70deg, #ff4d63 130deg, transparent 210deg, transparent 360deg)',
            }}
          />
        </span>
        {/* static soft halo on hover */}
        <span className="pointer-events-none absolute inset-0 rounded-full bg-reel-red/25 opacity-0 blur-md transition-opacity duration-300 group-hover:opacity-100" />
        {/* black pill body */}
        <span
          className={cn(
            'relative z-10 flex w-full items-center justify-center rounded-full bg-noir-100',
            'ring-1 ring-white/5',
          )}
        >
          {inner}
        </span>
      </button>
    );
  }

  const variantCls: Record<Exclude<Variant, 'shiny'>, string> = {
    solid: 'bg-reel-red text-white hover:bg-reel-red-soft shadow-glow-sm hover:shadow-glow',
    ghost: 'bg-white/5 text-white/90 hover:bg-white/10 ring-1 ring-white/10',
    outline: 'bg-transparent text-white ring-1 ring-white/15 hover:ring-reel-red/60 hover:text-white',
  };

  return (
    <button
      ref={ref}
      className={cn(
        'inline-flex items-center justify-center rounded-full font-medium tracking-tight',
        'transition-all duration-200 active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none',
        sizes[size],
        variantCls[variant],
        fullWidth && 'w-full',
        className,
      )}
      {...rest}
    >
      {leftIcon}
      {children}
      {rightIcon}
    </button>
  );
});

export default ShinyButton;
