import { useUiStore } from '@/store/uiStore';
import { ToastViewport } from '@/components/ui';

/** Bridges the uiStore toast queue to the presentational ToastViewport. */
export default function ToastHost() {
  const toasts = useUiStore((s) => s.toasts);
  const dismiss = useUiStore((s) => s.dismissToast);
  return <ToastViewport toasts={toasts} onDismiss={dismiss} />;
}
