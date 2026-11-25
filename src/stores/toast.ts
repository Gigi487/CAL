import { create } from 'zustand';
import { AppError, toAppError } from '@/utils/errors';
import { t } from '@/i18n';

export interface Toast {
  id: number;
  message: string;
  tone: 'neutral' | 'error';
  action?: { label: string; onPress: () => void };
  durationMs: number;
}

interface ToastState {
  current: Toast | null;
  queue: Toast[];
  show: (toast: Omit<Toast, 'id' | 'durationMs' | 'tone'> & { tone?: Toast['tone']; durationMs?: number }) => void;
  dismiss: (id: number) => void;
}

let seq = 1;

/** Material snackbar queue: one at a time, actionable when useful (undo). */
export const useToastStore = create<ToastState>((set, get) => ({
  current: null,
  queue: [],
  show: (toast) => {
    const item: Toast = {
      id: seq++,
      tone: toast.tone ?? 'neutral',
      durationMs: toast.durationMs ?? (toast.action ? 5000 : 3000),
      message: toast.message,
      action: toast.action,
    };
    if (!get().current) set({ current: item });
    else set((s) => ({ queue: [...s.queue, item].slice(-3) }));
  },
  dismiss: (id) => {
    const { current, queue } = get();
    if (current?.id !== id) return;
    const [next, ...rest] = queue;
    set({ current: next ?? null, queue: rest });
  },
}));

export const toast = (message: string, action?: Toast['action']) => useToastStore.getState().show({ message, action });

/** Shows an error in human words; technical details never reach the UI. */
export const toastError = (error: unknown) => {
  const e = error instanceof AppError ? error : toAppError(error);
  useToastStore.getState().show({ message: t(`errors.${e.code}`), tone: 'error' });
};
