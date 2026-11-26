import { create } from 'zustand';
import { todayKey } from '@/utils/date';

/**
 * Data of a previous day is history, and changing it is unusual enough to ask first.
 * Changes to today (or later) run at once, exactly as before; a change that touches an
 * earlier day waits for an explicit confirmation and is dropped on cancel.
 */

interface PastDayRequest {
  id: number;
  date: string;
  run: () => void;
  cancel?: () => void;
}

interface PastDayState {
  request: PastDayRequest | null;
  open: (date: string, run: () => void, cancel?: () => void) => void;
  settle: (confirmed: boolean) => void;
}

let seq = 1;

export const usePastDayStore = create<PastDayState>((set, get) => ({
  request: null,
  open: (date, run, cancel) => set({ request: { id: seq++, date, run, cancel } }),
  settle: (confirmed) => {
    const req = get().request;
    set({ request: null });
    if (!req) return;
    if (confirmed) req.run();
    else req.cancel?.();
  },
}));

/** The earliest day before `today` among `dates`, or null when the change only concerns today or later. */
export function earliestPastDay(dates: readonly (string | null | undefined)[], today: string = todayKey()): string | null {
  let out: string | null = null;
  for (const d of dates) if (d && d < today && (out == null || d < out)) out = d;
  return out;
}

/**
 * Runs `run` straight away when every day it changes is today or later; otherwise asks
 * "Stai modificando i dati di una giornata precedente…" and runs it only on confirmation.
 * Pass every day the action writes to (for a move or a copy: source and target).
 * `onCancel` undoes local, unsaved state (a typed note, a picked photo) when the user declines.
 */
export function confirmPastDayEdit(dates: string | readonly (string | null | undefined)[], run: () => void, onCancel?: () => void): void {
  const past = earliestPastDay(typeof dates === 'string' ? [dates] : dates);
  if (!past) {
    run();
    return;
  }
  usePastDayStore.getState().open(past, run, onCancel);
}

/** Promise form for async saves: true at once for today, otherwise the user's answer. */
export function askPastDayEdit(dates: string | readonly (string | null | undefined)[]): Promise<boolean> {
  return new Promise((resolve) => confirmPastDayEdit(dates, () => resolve(true), () => resolve(false)));
}
