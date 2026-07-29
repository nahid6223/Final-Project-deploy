import { useRef } from 'react';
import { cn } from '@/utils/cn';

/**
 * Segmented 6-digit code input for email confirmation / password reset codes.
 * Handles paste, arrow keys, and backspace navigation.
 */
export default function CodeInput({
  value,
  onChange,
  length = 6,
  error,
}: {
  value: string;
  onChange: (code: string) => void;
  length?: number;
  error?: boolean;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const chars = value.padEnd(length, ' ').slice(0, length).split('');

  const setChar = (i: number, c: string) => {
    const next = value.split('');
    next[i] = c;
    onChange(next.join('').replace(/\s/g, '').slice(0, length));
  };

  const handleChange = (i: number, raw: string) => {
    const digit = raw.replace(/\D/g, '').slice(-1);
    if (!digit) return;
    setChar(i, digit);
    if (i < length - 1) refs.current[i + 1]?.focus();
  };

  const handleKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      if (chars[i].trim()) {
        setChar(i, '');
      } else if (i > 0) {
        refs.current[i - 1]?.focus();
        setChar(i - 1, '');
      }
    } else if (e.key === 'ArrowLeft' && i > 0) {
      refs.current[i - 1]?.focus();
    } else if (e.key === 'ArrowRight' && i < length - 1) {
      refs.current[i + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const digits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (digits) {
      onChange(digits);
      refs.current[Math.min(digits.length, length - 1)]?.focus();
    }
  };

  return (
    <div className="flex justify-between gap-2" onPaste={handlePaste}>
      {Array.from({ length }).map((_, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          inputMode="numeric"
          maxLength={1}
          value={chars[i].trim()}
          onChange={(e) => handleChange(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          className={cn(
            'h-14 w-full rounded-xl border bg-noir-200/60 text-center font-mono text-xl text-white transition-colors focus:outline-none',
            error
              ? 'border-reel-red/70'
              : 'border-white/10 focus:border-reel-red/60 focus:shadow-glow-sm',
          )}
        />
      ))}
    </div>
  );
}
