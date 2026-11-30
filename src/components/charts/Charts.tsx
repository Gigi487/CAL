import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/theme';
import { niceRange, niceScale } from '@/utils/number';
import { fonts } from '@/theme/tokens';
import { Txt } from '@/components/ui';

export interface ShelfTick {
  /** Upper line under the column: weekday, day number or month. */
  primary: string;
  /** Lower line: day number, month, year or "oggi". */
  secondary?: string | null;
  /** When set, the lower line shows only where the group changes from the tick before (month, year). */
  group?: string;
}

export interface ShelfColumn {
  key: string;
  /** Name of the column in the reading above the plot ("gio 26 nov"). */
  label: string;
  /** Stacked segments bottom-up; a single segment for one-metric charts. */
  segments: { value: number; color: string }[];
  /** Text shown when the column is selected. */
  detail: string;
  empty?: boolean;
  /** Axis text; columns without one stay unlabelled, and ticks that would touch are thinned. */
  tick?: ShelfTick | null;
  /** The column holding today: a tonal band behind it and its tick in strong ink. */
  today?: boolean;
  /** A day still to come: no empty mark, a faint tick, not selectable. */
  future?: boolean;
}

const AXIS_W = 40;

/** Axis text sits on the 12 sp floor and follows the system font size (up to 1.3x); the axis column widens with it. */
function useAxis() {
  const { fontScale } = useWindowDimensions();
  const axisFont = 12 * Math.min(Math.max(fontScale, 1), 1.3);
  return { axisFont, axisW: Math.round((AXIS_W * axisFont) / 12) };
}
/** Room above the top gridline so its label is not clipped. */
const TOP = 10;

/**
 * "La mensola": each day is a small jar (a column) stacked with the same pantry
 * layers as the Home jar; the dashed line is the goal. Tap a column to read it.
 */
export function ShelfChart({
  columns,
  target,
  targetLabel,
  height = 200,
  format,
}: {
  columns: ShelfColumn[];
  target?: number | null;
  /** Legend for the dashed goal line, e.g. "obiettivo 2.400 kcal". */
  targetLabel?: string;
  height?: number;
  format: (v: number) => string;
}) {
  const { c } = useTheme();
  const { axisFont, axisW } = useAxis();
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const totals = columns.map((col) => col.segments.reduce((a, s) => a + s.value, 0));
  const { max, ticks: gridTicks } = niceScale(Math.max(target ?? 0, ...totals) * 1.05);
  const plotW = Math.max(0, width - axisW);
  const plotH = height - TOP;
  const slot = columns.length ? plotW / columns.length : 0;
  const barW = Math.max(2, Math.min(28, slot * 0.62));
  const y = (v: number) => TOP + plotH - (v / max) * plotH;
  const tickArea = axisFont * 2 + 14;
  const bandW = Math.max(2, Math.min(slot - 2, Math.max(barW + 12, slot * 0.86)));
  const ticks = useMemo(() => layoutTicks(columns, slot, axisFont), [columns, slot, axisFont]);

  // A new period brings new columns: a selection would point at the wrong day.
  const [prevColumns, setPrevColumns] = useState(columns);
  if (prevColumns !== columns && (prevColumns.length !== columns.length || prevColumns[0]?.key !== columns[0]?.key)) {
    setPrevColumns(columns);
    setSelected(null);
  }

  const onPress = (e: GestureResponderEvent) => {
    const x = e.nativeEvent.locationX - axisW;
    if (x < 0 || slot <= 0) return;
    const i = Math.min(columns.length - 1, Math.max(0, Math.floor(x / slot)));
    if (columns[i]?.future) return;
    setSelected((s) => (s === i ? null : i));
  };

  const sel = selected != null ? (columns[selected] ?? null) : null;

  return (
    <View>
      <View style={styles.readout}>
        <Txt variant="bodySmall" tone="ink2" tabular numberOfLines={1}>
          {sel ? `${sel.label} · ${sel.detail}` : ' '}
        </Txt>
      </View>
      <Pressable onLayout={(e) => setWidth(e.nativeEvent.layout.width)} onPress={onPress} accessibilityRole="image" style={{ height: height + tickArea }}>
        {width > 0 ? (
          <Svg width={width} height={height + tickArea}>
            {columns.map((col, i) =>
              col.today ? (
                <Rect key={`today-${col.key}`} x={axisW + i * slot + (slot - bandW) / 2} y={2} width={bandW} height={height + tickArea - 4} rx={Math.min(8, bandW / 2)} fill={c.surface2} />
              ) : null,
            )}
            {gridTicks.map((tk) => (
              <G key={tk}>
                <Line x1={axisW} x2={width} y1={y(tk)} y2={y(tk)} stroke={c.lineSoft} strokeWidth={1} />
                <SvgText x={axisW - 6} y={y(tk) + 4} fontSize={axisFont} fontFamily={fonts.medium} fill={c.ink3} textAnchor="end">
                  {format(tk)}
                </SvgText>
              </G>
            ))}
            {columns.map((col, i) => {
              const x = axisW + i * slot + (slot - barW) / 2;
              let acc = 0;
              const dim = selected != null && selected !== i;
              const tick = ticks.get(i);
              const tickColor = col.today ? c.ink : c.ink3;
              const tickFont = col.today ? fonts.bold : fonts.medium;
              // Centred under the column, but never past the plot's edges (the last day sits at the gutter).
              const tickX = tick ? Math.min(Math.max(x + barW / 2, axisW + tick.w / 2), width - tick.w / 2) : 0;
              return (
                <G key={col.key} opacity={dim ? 0.45 : 1}>
                  {col.empty && !col.future ? <Rect x={x} y={height - 2} width={barW} height={2} rx={1} fill={c.line} /> : null}
                  {col.future
                    ? null
                    : col.segments.map((s, j) => {
                        const h = (s.value / max) * plotH;
                        const rect = <Rect key={j} x={x} y={height - acc - h} width={barW} height={Math.max(0, h)} fill={s.color} rx={j === col.segments.length - 1 ? Math.min(3, barW / 3) : 0} />;
                        acc += h;
                        return rect;
                      })}
                  {tick ? (
                    <G opacity={col.future ? 0.55 : 1}>
                      <SvgText x={tickX} y={height + axisFont + 4} fontSize={axisFont} fontFamily={tickFont} fill={tickColor} textAnchor="middle">
                        {tick.primary}
                      </SvgText>
                      {tick.secondary ? (
                        <SvgText x={tickX} y={height + axisFont * 2 + 7} fontSize={axisFont} fontFamily={tickFont} fill={tickColor} textAnchor="middle">
                          {tick.secondary}
                        </SvgText>
                      ) : null}
                    </G>
                  ) : null}
                </G>
              );
            })}
            {target ? <Line x1={axisW} x2={width} y1={y(target)} y2={y(target)} stroke={c.ink} strokeOpacity={0.7} strokeWidth={1.5} strokeDasharray="5 4" /> : null}
          </Svg>
        ) : null}
      </Pressable>
      {target && targetLabel ? (
        <View style={[styles.goalLegend, { marginLeft: axisW }]}>
          <Svg width={22} height={4}>
            <Line x1={0} x2={22} y1={2} y2={2} stroke={c.ink} strokeOpacity={0.7} strokeWidth={1.5} strokeDasharray="5 4" />
          </Svg>
          <Txt variant="caption" tone="ink3">
            {targetLabel}
          </Txt>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Which ticks to draw, and with which lower line. Today's tick is placed first, then the
 * others from the most recent backwards, each kept only if it clears those already placed;
 * a group label (month, year) shows where it changes along the kept ticks.
 */
function layoutTicks(columns: ShelfColumn[], slot: number, axisFont: number): Map<number, { primary: string; secondary: string | null; w: number }> {
  const out = new Map<number, { primary: string; secondary: string | null; w: number }>();
  if (slot <= 0) return out;
  const textW = (text?: string | null) => (text ? text.length * axisFont * 0.62 : 0);
  const candidates: { i: number; tick: ShelfTick; today: boolean }[] = [];
  columns.forEach((col, i) => {
    if (col.tick) candidates.push({ i, tick: col.tick, today: !!col.today });
  });
  candidates.sort((a, b) => Number(b.today) - Number(a.today) || b.i - a.i);
  const kept: { i: number; w: number }[] = [];
  for (const cand of candidates) {
    const w = Math.max(textW(cand.tick.primary), textW(cand.tick.secondary));
    if (kept.every((k) => Math.abs(k.i - cand.i) * slot >= (k.w + w) / 2 + 6)) kept.push({ i: cand.i, w });
  }
  kept.sort((a, b) => a.i - b.i);
  let lastGroup: string | undefined;
  for (const { i, w } of kept) {
    const tick = columns[i].tick as ShelfTick;
    const showSecondary = tick.group == null || tick.group !== lastGroup;
    if (tick.group != null) lastGroup = tick.group;
    out.set(i, { primary: tick.primary, secondary: showSecondary ? (tick.secondary ?? null) : null, w });
  }
  return out;
}

export interface TrendPoint {
  key: string;
  /** Day number (days since the epoch): the x axis is time, not the order of the points. */
  x: number;
  y: number;
  /** Reading shown above the plot when the point is selected. */
  label: string;
}

export interface TrendTick {
  /** Day number of the tick. */
  x: number;
  primary: string;
  secondary?: string | null;
  /** As in the shelf chart: the lower line shows only where the group changes (month, year). */
  group?: string;
  /** Today: always kept, set in strong ink. */
  strong?: boolean;
}

/** Room above the top gridline and below the lowest, so labels and dots are not clipped. */
const TREND_TOP = 10;
const TREND_BOTTOM = 8;
/** Horizontal room inside the plot so the first and last dots clear the axis and the gutter. */
const TREND_INSET = 10;

/**
 * Weight over time on a real time axis: the period runs from `domain[0]` to `domain[1]`
 * (days), each weigh-in is a dot on its day, the moving average is the semola line and
 * its last point (the figure on the plate) is marked. Tap the plot to read the nearest
 * weigh-in above it.
 */
export function TrendChart({
  points,
  average,
  domain,
  ticks,
  height = 180,
  minSpan = 1,
  format,
  accessibilityLabel,
}: {
  points: TrendPoint[];
  average: { x: number; y: number }[];
  domain: [number, number];
  ticks: TrendTick[];
  height?: number;
  /** Smallest value range the axis shows (1 kg), so a flat week is not drawn as a cliff. */
  minSpan?: number;
  format: (v: number) => string;
  accessibilityLabel?: string;
}) {
  const { c } = useTheme();
  const { axisFont, axisW } = useAxis();
  const [width, setWidth] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const scale = useMemo(() => {
    const ys = [...points, ...average].map((p) => p.y);
    return niceRange(Math.min(...ys), Math.max(...ys), minSpan);
  }, [points, average, minSpan]);
  const [x0, x1] = domain;
  const left = axisW + TREND_INSET;
  const plotW = Math.max(1, width - TREND_INSET - left);
  const sx = (x: number) => (x1 <= x0 ? left + plotW / 2 : left + ((x - x0) / (x1 - x0)) * plotW);
  const sy = (y: number) => TREND_TOP + (1 - (y - scale.min) / (scale.max - scale.min || 1)) * (height - TREND_TOP - TREND_BOTTOM);
  const tickArea = axisFont * 2 + 14;
  const kept = useMemo(() => layoutTrendTicks(ticks, (x) => (x1 <= x0 ? 0.5 : (x - x0) / (x1 - x0)), plotW, axisFont), [ticks, x0, x1, plotW, axisFont]);

  // A new period brings other points: a selection that is no longer drawn is dropped.
  const sel = selectedKey != null ? (points.find((p) => p.key === selectedKey) ?? null) : null;
  if (points.length === 0) return null;

  const onPress = (e: GestureResponderEvent) => {
    const x = e.nativeEvent.locationX;
    const nearest = points.reduce((best, p) => (Math.abs(sx(p.x) - x) < Math.abs(sx(best.x) - x) ? p : best));
    setSelectedKey((k) => (k === nearest.key ? null : nearest.key));
  };

  const line = average.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join('');
  const last = average[average.length - 1];
  const plotBottom = height - TREND_BOTTOM;

  return (
    <View>
      <View style={styles.readout}>
        <Txt variant="bodySmall" tone="ink2" tabular numberOfLines={1}>
          {sel ? sel.label : ' '}
        </Txt>
      </View>
      <Pressable onLayout={(e) => setWidth(e.nativeEvent.layout.width)} onPress={onPress} accessibilityRole="image" accessibilityLabel={accessibilityLabel} style={{ height: height + tickArea }}>
        {width > 0 ? (
          <Svg width={width} height={height + tickArea}>
            {scale.ticks.map((tk) => (
              <G key={`y${tk}`}>
                <Line x1={axisW} x2={width} y1={sy(tk)} y2={sy(tk)} stroke={c.lineSoft} strokeWidth={1} />
                <SvgText x={axisW - 6} y={sy(tk) + 4} fontSize={axisFont} fontFamily={fonts.medium} fill={c.ink3} textAnchor="end">
                  {format(tk)}
                </SvgText>
              </G>
            ))}
            {kept.map((tk) => {
              const x = left + tk.at * plotW;
              const tx = Math.min(Math.max(x, axisW + tk.w / 2), width - tk.w / 2);
              const color = tk.strong ? c.ink : c.ink3;
              const font = tk.strong ? fonts.bold : fonts.medium;
              return (
                <G key={`x${tk.x}`}>
                  <Line x1={x} x2={x} y1={TREND_TOP} y2={plotBottom} stroke={c.lineSoft} strokeWidth={1} />
                  <SvgText x={tx} y={height + axisFont + 4} fontSize={axisFont} fontFamily={font} fill={color} textAnchor="middle">
                    {tk.primary}
                  </SvgText>
                  {tk.secondary ? (
                    <SvgText x={tx} y={height + axisFont * 2 + 7} fontSize={axisFont} fontFamily={font} fill={color} textAnchor="middle">
                      {tk.secondary}
                    </SvgText>
                  ) : null}
                </G>
              );
            })}
            {sel ? <Line x1={sx(sel.x)} x2={sx(sel.x)} y1={TREND_TOP} y2={plotBottom} stroke={c.ink3} strokeWidth={1} /> : null}
            {points.map((p) => (
              <Circle key={p.key} cx={sx(p.x)} cy={sy(p.y)} r={3} fill={c.ink3} opacity={sel && sel.key !== p.key ? 0.45 : 1} />
            ))}
            {average.length > 1 ? <Path d={line} stroke={c.semola} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" /> : null}
            {last ? <Circle cx={sx(last.x)} cy={sy(last.y)} r={5} fill={c.semola} stroke={c.ground} strokeWidth={2} /> : null}
            {sel ? <Circle cx={sx(sel.x)} cy={sy(sel.y)} r={5} fill={c.ink} stroke={c.ground} strokeWidth={2} /> : null}
          </Svg>
        ) : null}
      </Pressable>
    </View>
  );
}

/**
 * Which time ticks to draw: today first, then the others from the most recent backwards,
 * each kept only if it clears those already placed; the group label (month, year) shows
 * where it changes along the kept ticks. `at` is the tick's position across the plot (0..1).
 */
function layoutTrendTicks(
  ticks: TrendTick[],
  at: (x: number) => number,
  plotW: number,
  axisFont: number,
): { x: number; at: number; primary: string; secondary: string | null; w: number; strong: boolean }[] {
  if (plotW <= 1) return [];
  const textW = (text?: string | null) => (text ? text.length * axisFont * 0.62 : 0);
  const candidates = ticks
    .map((tk) => ({ tk, at: at(tk.x), w: Math.max(textW(tk.primary), textW(tk.secondary)) }))
    .filter((t) => t.at >= -0.001 && t.at <= 1.001)
    .sort((a, b) => Number(!!b.tk.strong) - Number(!!a.tk.strong) || b.tk.x - a.tk.x);
  const kept: typeof candidates = [];
  for (const cand of candidates) {
    if (kept.every((k) => Math.abs(k.at - cand.at) * plotW >= (k.w + cand.w) / 2 + 8)) kept.push(cand);
  }
  kept.sort((a, b) => a.tk.x - b.tk.x);
  let lastGroup: string | undefined;
  return kept.map(({ tk, at: pos, w }) => {
    const showSecondary = tk.group == null || tk.group !== lastGroup;
    if (tk.group != null) lastGroup = tk.group;
    return { x: tk.x, at: pos, primary: tk.primary, secondary: showSecondary ? (tk.secondary ?? null) : null, w, strong: !!tk.strong };
  });
}

/** 100% bar of energy shares (protein / carbs / fat) with labels underneath. */
export function SplitBar({ parts }: { parts: { label: string; value: number; color: string }[] }) {
  const { radius } = useTheme();
  const total = parts.reduce((a, p) => a + p.value, 0) || 1;
  return (
    <View>
      <View style={[styles.split, { borderRadius: radius.sm }]}>
        {parts.map((p) => (
          <View key={p.label} style={{ flex: Math.max(0.0001, p.value), backgroundColor: p.color }} />
        ))}
      </View>
      <View style={styles.splitLegend}>
        {parts.map((p) => (
          <View key={p.label} style={styles.splitItem}>
            <View style={[styles.swatch, { backgroundColor: p.color }]} />
            <Txt variant="bodySmall" tone="ink2" tabular>
              {`${p.label} ${Math.round((p.value / total) * 100)}%`}
            </Txt>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  readout: { minHeight: 20, marginBottom: 4 },
  goalLegend: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  split: { flexDirection: 'row', height: 14, overflow: 'hidden' },
  splitLegend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 8 },
  splitItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 2 },
});
