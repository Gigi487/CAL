import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import type { ThemePreference } from '@/types/domain';
import { dark, light, motion, radius, space, type, type Palette } from './tokens';

export interface Theme {
  c: Palette;
  isDark: boolean;
  type: typeof type;
  space: typeof space;
  radius: typeof radius;
  motion: typeof motion;
  reduceMotion: boolean;
}

const ThemeContext = createContext<Theme | null>(null);

export function ThemeProvider({ preference, children }: { preference: ThemePreference; children: ReactNode }) {
  const system = useColorScheme();
  const reduceMotion = useReducedMotion();
  const isDark = preference === 'system' ? system !== 'light' : preference === 'dark';
  const value = useMemo<Theme>(
    () => ({ c: isDark ? dark : light, isDark, type, space, radius, motion, reduceMotion }),
    [isDark, reduceMotion],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme outside ThemeProvider');
  return ctx;
}

/** Macro colour by key, so charts and rows never pick colours ad hoc. */
export const macroColor = (c: Palette, key: 'protein' | 'carbs' | 'fat' | 'water' | 'energyKcal' | 'fiber'): string =>
  key === 'protein' ? c.bresaola : key === 'carbs' ? c.semola : key === 'fat' ? c.olio : key === 'water' ? c.acqua : key === 'fiber' ? c.ink3 : c.semola;

export { dark, light } from './tokens';
