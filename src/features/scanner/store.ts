import { create } from 'zustand';
import type { MealType } from '@/types/domain';

export type ScanMode = 'dish' | 'single' | 'package' | 'label' | 'barcode';

export interface ScanSession {
  id: number;
  mode: Exclude<ScanMode, 'barcode'>;
  photoUri: string;
  /** Normalised crop of the framing guide (label mode, camera captures only). */
  crop: { x: number; y: number; width: number; height: number } | null;
  date: string;
  meal: MealType;
  /** A barcode the product should be linked to (from "barcode not found"). */
  barcode: string | null;
  /** Name/brand carried over when switching from package to label mode. */
  carry: { name?: string; brand?: string } | null;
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
