import { useCallback } from 'react';
import { localeOf, useT } from '@/i18n';
import type { PortionUnit } from '@/types/domain';
import { fromDateKey, todayKey, addDays } from '@/utils/date';
import { kgToLb } from '@/services/nutrition/portions';
import { useAppStore } from '@/stores/app';
import { formatNumber } from '@/utils/number';

/** Locale-aware number, date and unit formatting in one place. */
export function useFormat() {
  const { t, lang } = useT();
  const locale = localeOf(lang);
  const weightUnit = useAppStore((s) => s.settings?.weightUnit ?? 'kg');
  const energyUnit = useAppStore((s) => s.settings?.energyUnit ?? 'kcal');

  const num = useCallback(
    (value: number | null | undefined, digits = 0): string => (value == null || !Number.isFinite(value) ? '–' : formatNumber(value, lang, digits)),
    [lang],
  );

  /** Grams with one decimal under 10 g, none above. */
  const grams = useCallback((value: number | null | undefined) => (value == null ? '–' : num(value, Math.abs(value) < 10 ? 1 : 0)), [num]);

  const energy = useCallback(
    (kcal: number | null | undefined): { value: string; unit: string } =>
      energyUnit === 'kj' ? { value: num(kcal == null ? null : kcal * 4.184), unit: 'kJ' } : { value: num(kcal), unit: 'kcal' },
    [energyUnit, num],
  );

  const bodyWeight = useCallback(
    (kg: number | null | undefined): string => (kg == null ? '–' : weightUnit === 'lb' ? `${num(kgToLb(kg), 1)} lb` : `${num(kg, 1)} kg`),
    [weightUnit, num],
  );

  const dayLabel = useCallback(
    (date: string, style: 'long' | 'short' = 'long'): string => {
      const today = todayKey();
      if (date === today) return t('common.today');
      if (date === addDays(today, -1)) return t('common.yesterday');
      if (date === addDays(today, 1)) return t('common.tomorrow');
      return fromDateKey(date).toLocaleDateString(locale, style === 'long' ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short' });
    },
    [locale, t],
  );

  const fullDate = useCallback(
    (date: string) => {
      const s = fromDateKey(date).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
      return s.charAt(0).toUpperCase() + s.slice(1);
    },
    [locale],
  );

  const shortDate = useCallback((date: string) => fromDateKey(date).toLocaleDateString(locale, { day: 'numeric', month: 'short' }), [locale]);

  /** A span of days: "16–22 novembre 2026", "30 nov – 6 dic 2026", "29 dic 2025 – 4 gen 2026". */
  const periodLabel = useCallback(
    (start: string, end: string) => {
      const a = fromDateKey(start);
      const b = fromDateKey(end);
      const month = (d: Date, style: 'long' | 'short') => d.toLocaleDateString(locale, { month: style });
      if (a.getFullYear() !== b.getFullYear()) return `${a.getDate()} ${month(a, 'short')} ${a.getFullYear()} – ${b.getDate()} ${month(b, 'short')} ${b.getFullYear()}`;
      if (a.getMonth() !== b.getMonth()) return `${a.getDate()} ${month(a, 'short')} – ${b.getDate()} ${month(b, 'short')} ${b.getFullYear()}`;
      if (start === end) return `${a.getDate()} ${month(a, 'long')} ${a.getFullYear()}`;
      return `${a.getDate()}–${b.getDate()} ${month(b, 'long')} ${b.getFullYear()}`;
    },
    [locale],
  );

  const unitLabel = useCallback(
    (unit: PortionUnit, amount: number, servingLabel?: string | null): string => {
      const plural = amount !== 1;
      switch (unit) {
        case 'serving':
          return servingLabel || (plural ? t('units.servings') : t('units.serving'));
        case 'piece':
          return plural ? t('units.pieces') : t('units.piece');
        case 'tbsp':
          return plural ? t('units.tbspPlural') : t('units.tbsp');
        case 'tsp':
          return plural ? t('units.tspPlural') : t('units.tsp');
        default:
          return t(`units.${unit}`);
      }
    },
    [t],
  );

  const quantity = useCallback(
    (amount: number, unit: PortionUnit, servingLabel?: string | null) => `${num(amount, amount < 10 ? 2 : 0)} ${unitLabel(unit, amount, servingLabel)}`,
    [num, unitLabel],
  );

  return { num, grams, energy, bodyWeight, dayLabel, fullDate, shortDate, periodLabel, unitLabel, quantity, locale, weightUnit, energyUnit };
}
