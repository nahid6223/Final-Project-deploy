import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/utils/cn';

/** Glass modal with backdrop blur + scale/fade transition. */
export default function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}) {
  const widths = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl' };
  // Portal to <body> so the fixed overlay is centred on the viewport, not trapped inside an
  // ancestor that establishes a containing block for `position: fixed` — e.g. the glass navbar's
  // `backdrop-filter` (which was pinning modals opened from the profile menu to the top).
  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
        >
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className={cn(
              'glass relative z-10 flex max-h-[calc(100vh-2rem)] w-full flex-col rounded-2xl p-4 shadow-2xl sm:p-6',
              widths[size],
            )}
          >
            {title && (
              <div className="mb-4 flex shrink-0 items-center justify-between gap-4">
                <h3 className="text-lg font-bold text-white">{title}</h3>
                <button
                  onClick={onClose}
                  aria-label="Close"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-white/50 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" className="fill-current">
                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
                  </svg>
                </button>
              </div>
            )}
            {/* Only the body scrolls; the -mx-6/px-6 keeps content flush with the
                panel padding while giving the scrollbar breathing room. */}
            <div className="-mx-4 min-h-0 flex-1 overflow-y-auto px-4 text-sm text-white/75 sm:-mx-6 sm:px-6">
              {children}
            </div>
            {footer && <div className="mt-6 flex shrink-0 justify-end gap-3">{footer}</div>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
