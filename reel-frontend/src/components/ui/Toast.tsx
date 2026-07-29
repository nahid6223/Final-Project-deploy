import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/utils/cn';

export type ToastKind = 'success' | 'error' | 'info';

export interface ToastData {
  id: string;
  kind: ToastKind;
  message: string;
}

const styles: Record<ToastKind, string> = {
  success: 'border-emerald-500/40 text-emerald-300',
  error: 'border-reel-red/50 text-reel-red-soft',
  info: 'border-white/15 text-white/80',
};

/**
 * Presentational toast stack. A `uiStore` will own the queue; this renders it.
 * Fixed bottom-right, stacked, auto-dismiss handled by the store.
 */
export function ToastViewport({ toasts, onDismiss }: { toasts: ToastData[]; onDismiss: (id: string) => void }) {
  return (
    <div className="fixed bottom-5 right-5 z-[200] flex w-80 flex-col gap-2">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, x: 40, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 40, scale: 0.9 }}
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            onClick={() => onDismiss(t.id)}
            className={cn(
              'glass cursor-pointer rounded-xl border px-4 py-3 text-sm shadow-lg',
              styles[t.kind],
            )}
          >
            {t.message}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
