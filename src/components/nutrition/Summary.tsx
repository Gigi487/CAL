import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { useT } from '@/i18n';
import { useFormat } from '@/hooks/useFormat';
import { goalProgress, isPartialSum, macroEnergyKcal } from '@/services/nutrition/calc';
import { useTheme } from '@/theme';
import type { NutrientValues, NutritionGoals } from '@/types/domain';
import { Rail, Txt } from '@/components/ui';

/** Counts toward a new number in ~250 ms (instant with Remove animations). */
export function useCountUp(target: number): number {
  const { reduceMotion } = useTheme();
  const [value, setValue] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (reduceMotion) {
      from.current = target;
      return;
    }
    const start = from.current;
    const t0 = Date.now();
    let frame = 0;
    const tick = () => {
      const k = Math.min(1, (Date.now() - t0) / 260);
      const eased = 1 - (1 - k) ** 3;
      setValue(start + (target - start) * eased);
      if (k < 1) frame = requestAnimationFrame(tick);
      else from.current = target;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, reduceMotion]);
  return reduceMotion ? target : value;
}

/**
 * The one reversed plate of the Home screen: what is left of the energy goal.
 * Above the goal it says so neutrally ("kcal oltre l'obiettivo"), never in red.
 */
export function RemainingPlate({ consumed, goal, style }: { consumed: number; goal: number; style?: StyleProp<ViewStyle> }) {
  const { c, radius } = useTheme();
  const { t } = useT();
  const { num, energy } = useFormat();
  const prog = goalProgress(consumed, goal);
  const over = prog.over > 0;
  const big = useCountUp(over ? prog.over : prog.remaining);
  const e = energy(big);
  const totals = `${energy(consumed).value} / ${energy(goal).value} ${e.unit}`;
  return (
    <View
      style={[styles.plate, { backgroundColor: c.plateBg, borderRadius: radius.xl }, style]}
      accessible
      accessibilityLabel={`${e.value} ${over ? t('home.overKcal', { unit: e.unit }) : t('home.remainingKcal', { unit: e.unit })}. ${totals}. ${prog.percent}%`}
    >
      <View>
        {/* Already 64 sp: it keeps its size at large system font scales (the labels around it scale);
            fit-to-width only rescues extreme values such as a 6-digit kJ figure. */}
        <Txt variant="display" color={c.plateInk} tabular numberOfLines={1} maxFontSizeMultiplier={1} adjustsFontSizeToFit minimumFontScale={0.6}>
          {e.value}
        </Txt>
        <Txt variant="bodyStrong" color={c.plateInk} style={styles.plateLabel}>
          {over ? t('home.overKcal', { unit: e.unit }) : t('home.remainingKcal', { unit: e.unit })}
        </Txt>
      </View>
      <View style={[styles.plateFoot, { borderTopColor: c.plateLine }]}>
        <Txt variant="bodySmall" color={c.plateInk2} tabular numberOfLines={1} style={styles.flex}>
          <Txt variant="label" color={c.plateInk} tabular>
            {energy(consumed).value}
          </Txt>
          {` / ${energy(goal).value} ${e.unit}`}
        </Txt>
        <Txt variant="label" color={c.plateInk} tabular>
          {num(prog.percent)}%
        </Txt>
      </View>
    </View>
  );
}

type MacroKey = 'protein' | 'carbs' | 'fat';

/** Width of the label column left of the shared rail; every bar on Home starts after it. */
export const RAIL_LABEL_WIDTH = 116;
export const RAIL_GAP = 12;

/** Three macro rows on one shared rail: consumed / goal, what is left, bar. */
export function MacroRows({ totals, goals, style }: { totals: NutrientValues; goals: NutritionGoals; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const { t } = useT();
  const { grams } = useFormat();
  const { width, fontScale } = useWindowDimensions();
  // One layout for the three rows: figures and "mancano" share a line only when the widest
  // case fits the rail column (about 215 dp at 1x); otherwise every row stacks them.
  const railWidth = width - 40 - RAIL_LABEL_WIDTH - RAIL_GAP;
  const stacked = railWidth < 215 * fontScale;
  const rows: { key: MacroKey; color: string; goal: number }[] = [
    { key: 'protein', color: c.bresaola, goal: goals.protein },
    { key: 'carbs', color: c.semola, goal: goals.carbs },
    { key: 'fat', color: c.olio, goal: goals.fat },
  ];
  return (
    <View style={style}>
      {rows.map((r) => {
        const prog = goalProgress(totals[r.key], r.goal);
        const isOver = prog.over > 0;
        const status = isOver ? t('common.over', { value: `${grams(prog.over)} g` }) : t('common.missing', { value: `${grams(prog.remaining)} g` });
        return (
          <View key={r.key} style={styles.macroRow} accessible accessibilityLabel={`${t(`nutrients.${r.key}`)} ${grams(prog.consumed)} ${t('common.of')} ${grams(r.goal)} g, ${prog.percent}%, ${status}`}>
            <View style={styles.macroName}>
              <View style={[styles.swatch, { backgroundColor: r.color }]} />
              <Txt variant="bodyStrong" numberOfLines={1}>
                {t(`nutrients.${r.key}`)}
              </Txt>
            </View>
            <View style={styles.flex}>
              <View style={stacked ? styles.macroValuesStacked : styles.macroValues}>
                <Txt variant="bodySmall" tone="ink2" tabular style={styles.figureLine}>
                  <Txt variant="bodyStrong" tabular>
                    {grams(prog.consumed)}
                  </Txt>
                  {` / ${grams(r.goal)} g · ${prog.percent}%`}
                </Txt>
                {/* Past the goal the status reads in orange, so it stands out from "mancano". */}
                <Txt variant="bodySmall" tone="ink2" color={isOver ? c.warning : undefined} tabular>
                  {status}
                </Txt>
              </View>
              <Rail ratio={prog.ratio} color={r.color} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

/**
 * Secondary nutrients, only those known for the day ("quando disponibili"), as one ruled strip:
 * up to five cells share a row (four at large font sizes), more wrap by whole cells.
 * Partial sums are marked with "≥".
 */
export function NutrientGrid({ totals, partial, style }: { totals: NutrientValues; partial?: NutrientValues[]; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const { t } = useT();
  const { grams, num } = useFormat();
  const { fontScale } = useWindowDimensions();
  const fmt = (key: keyof NutrientValues, unit: 'g' | 'mg') => {
    const v = totals[key];
    if (v == null) return null;
    const isPartial = partial ? isPartialSum(partial, key) : false;
    return `${isPartial ? '≥ ' : ''}${unit === 'mg' ? num(v) : grams(v)} ${unit}`;
  };
  const cells = [
    { key: 'fiber', label: t('nutrients.fiber'), value: fmt('fiber', 'g') },
    { key: 'sugars', label: t('nutrients.sugarsShort'), value: fmt('sugars', 'g') },
    { key: 'saturatedFat', label: t('nutrients.saturatedShort'), value: fmt('saturatedFat', 'g') },
    { key: 'salt', label: t('nutrients.salt'), value: fmt('salt', 'g') },
    { key: 'sodium', label: t('nutrients.sodium'), value: fmt('sodium', 'mg') },
    { key: 'cholesterol', label: t('nutrients.cholesterol'), value: fmt('cholesterol', 'mg') },
  ].filter((x): x is { key: string; label: string; value: string } => x.value != null);
  if (cells.length === 0) return null;
  const maxPerRow = fontScale >= 1.15 ? 4 : 5;
  const perRow = cells.length <= maxPerRow ? cells.length : 3;
  return (
    <View style={[styles.grid, { borderColor: c.line }, style]}>
      {cells.map((it, i) => (
        <View
          key={it.key}
          style={[
            styles.gridCell,
            { width: `${100 / perRow}%`, paddingHorizontal: perRow >= 5 ? 8 : 10, borderColor: c.line, borderLeftWidth: i % perRow === 0 ? 0 : StyleSheet.hairlineWidth, borderTopWidth: i < perRow ? 0 : StyleSheet.hairlineWidth },
          ]}
          accessible
          accessibilityLabel={`${it.label}, ${it.value}`}
        >
          <Txt variant="caption" tone="ink2" numberOfLines={1}>
            {it.label}
          </Txt>
          <Txt variant="bodyStrong" tabular numberOfLines={1}>
            {it.value}
          </Txt>
        </View>
      ))}
      {/* An incomplete last row keeps its rules: empty cells close the grid. */}
      {Array.from({ length: (perRow - (cells.length % perRow)) % perRow }, (_, k) => (
        <View
          key={`empty-${k}`}
          style={[styles.gridCell, { width: `${100 / perRow}%`, borderColor: c.line, borderLeftWidth: StyleSheet.hairlineWidth, borderTopWidth: cells.length >= perRow ? StyleSheet.hairlineWidth : 0 }]}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        />
      ))}
    </View>
  );
}

/** Thin layered band: the composition of one meal in the jar's colours. */
export function MacroBand({ values, width = 160, height = 4, style }: { values: NutrientValues; width?: number | `${number}%`; height?: number; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const k = macroEnergyKcal(values);
  const total = k.protein + k.carbs + k.fat;
  if (total <= 0) return <View style={[{ width, height, borderRadius: height / 2, backgroundColor: c.surface2 }, style]} />;
  return (
    <View style={[styles.band, { width, height, borderRadius: height / 2 }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ flex: k.protein, backgroundColor: c.bresaola }} />
      <View style={{ flex: k.carbs, backgroundColor: c.semola }} />
      <View style={{ flex: k.fat, backgroundColor: c.olio }} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  plate: { flex: 1, padding: 18, paddingBottom: 14, justifyContent: 'space-between' },
  plateLabel: { marginTop: 6 },
  plateFoot: { flexDirection: 'row', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth * 2, paddingTop: 10, gap: 8 },
  // Top-aligned with a shared 21 sp line so the macro name sits on the figures' baseline.
  macroRow: { flexDirection: 'row', alignItems: 'flex-start', minHeight: 44, paddingTop: 6, gap: RAIL_GAP },
  macroName: { width: RAIL_LABEL_WIDTH, minHeight: 21, flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  figureLine: { lineHeight: 21 },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  // Wraps the status under the figures at large font sizes instead of running past the gutter.
  macroValues: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6, columnGap: 8 },
  macroValuesStacked: { marginBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
  gridCell: { paddingVertical: 8, gap: 1 },
  band: { flexDirection: 'row', overflow: 'hidden' },
});
