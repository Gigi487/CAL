import { create } from 'zustand';
import type { MealType } from '@/types/domain';

/** A nutrition-label photo waiting to be read and confirmed. */
export interface ScanSession {
  id: number;
  photoUri: string;
  /** Normalised crop of the framing guide (camera captures only). */
  crop: { x: number; y: number; width: number; height: number } | null;
  date: string;
  meal: MealType;
  /** A barcode the product should be linked to (from "barcode not found"). */
  barcode: string | null;
}

interface ScanState {
  session: ScanSession | null;
  start: (s: Omit<ScanSession, 'id'>) => void;
  clear: () => void;
}

let seq = 1;

/** Hands the captured photo from the camera to the review screen without URL params. */
export const useScanStore = create<ScanState>((set) => ({
  session: null,
  start: (s) => set({ session: { ...s, id: seq++ } }),
  clear: () => set({ session: null }),
}));
