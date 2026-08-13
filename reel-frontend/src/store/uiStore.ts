import { create } from 'zustand';
import type { ToastData, ToastKind } from '@/components/ui/Toast';
import { generateId } from '@/utils/id';

interface UiState {
  toasts: ToastData[];
  pushToast: (kind: ToastKind, message: string, ttl?: number) => void;
  dismissToast: (id: string) => void;
}

export const useUiStore = create<UiState>((set, get) => ({
  toasts: [],

  pushToast: (kind, message, ttl = 4000) => {
    const id = generateId();
    set((s) => ({ toasts: [...s.toasts, { id, kind, message }] }));
    if (ttl > 0) {
      window.setTimeout(() => get().dismissToast(id), ttl);
    }
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

/** Non-hook toast helpers for modules outside React (e.g. the Axios interceptor). */
export const toast = {
  success: (m: string) => useUiStore.getState().pushToast('success', m),
  error: (m: string) => useUiStore.getState().pushToast('error', m),
  info: (m: string) => useUiStore.getState().pushToast('info', m),
};
