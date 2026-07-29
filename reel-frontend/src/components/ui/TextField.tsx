import { forwardRef, useState } from 'react';
import type { InputHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/utils/cn';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  icon?: ReactNode;
}

/** Red-noir form input: floating label, hairline border that glows red on focus,
 *  inline error, and a show/hide toggle for password fields. */
const TextField = forwardRef<HTMLInputElement, TextFieldProps>(function TextField(
  { label, error, hint, icon, type = 'text', className, id, ...rest },
  ref,
) {
  const [show, setShow] = useState(false);
  const isPassword = type === 'password';
  const inputType = isPassword && show ? 'text' : type;
  const fieldId = id ?? rest.name ?? label?.toLowerCase().replace(/\s+/g, '-');

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={fieldId} className="mb-1.5 block text-[13px] font-medium text-white/70">
          {label}
        </label>
      )}
      <div
        className={cn(
          'group flex items-center gap-2 rounded-xl border bg-noir-200/60 px-3.5 transition-colors',
          error
            ? 'border-reel-red/70'
            : 'border-white/10 focus-within:border-reel-red/60 focus-within:shadow-glow-sm',
        )}
      >
        {icon && <span className="text-white/35">{icon}</span>}
        <input
          ref={ref}
          id={fieldId}
          type={inputType}
          className={cn(
            'h-11 w-full bg-transparent text-sm text-white placeholder:text-white/30 focus:outline-none',
            className,
          )}
          {...rest}
        />
        {isPassword && (
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setShow((s) => !s)}
            className="text-white/35 transition-colors hover:text-white/70"
            aria-label={show ? 'Hide password' : 'Show password'}
          >
            {show ? <EyeOff /> : <Eye />}
          </button>
        )}
      </div>
      {error ? (
        <p className="mt-1.5 text-xs text-reel-red-soft">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-white/40">{hint}</p>
      ) : null}
    </div>
  );
});

export default TextField;

const Eye = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);
const EyeOff = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M17.94 17.94A10.07 10.07 0 0112 20c-6.5 0-10-7-10-7a18.5 18.5 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c6.5 0 10 7 10 7a18.5 18.5 0 01-2.16 3.19M1 1l22 22" />
  </svg>
);
