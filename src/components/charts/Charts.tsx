import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/theme';
import { niceScale } from '@/utils/number';
import { fonts } from '@/theme/tokens';
import { Txt } from '@/components/ui';

export interface ShelfColumn {
  key: string;
  label: string;
  /** Stacked segments bottom-up; a single segment for one-metric charts. */
  segments: { value: number; color: string }[];
  /** Text shown when the column is selected. */
  detail: string;
  empty?: boolean;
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
  const { max, ticks } = niceScale(Math.max(target ?? 0, ...totals) * 1.05);
  const plotW = Math.max(0, width - axisW);
  const plotH = height - TOP;
  const slot = columns.length ? plotW / columns.length : 0;
  const barW = Math.max(2, Math.min(28, slot * 0.62));
  const y = (v: number) => TOP + plotH - (v / max) * plotH;

  const onPress = (e: GestureResponderEvent) => {
    const x = e.nativeEvent.locationX - axisW;
    if (x < 0 || slot <= 0) return;
    const i = Math.min(columns.length - 1, Math.max(0, Math.floor(x / slot)));
    setSelected((s) => (s === i ? null : i));
  };

  const sel = selected != null ? columns[selected] : null;
  const labelEvery = Math.max(1, Math.ceil(columns.length / 6));

  return (
    <View>
      <View style={styles.readout}>
        <Txt variant="bodySmall" tone="ink2" numberOfLines={1}>
          {sel ? `${sel.label} · ${sel.detail}` : ' '}
        </Txt>
      </View>
      <Pressable onLayout={(e) => setWidth(e.nativeEvent.layout.width)} onPress={onPress} accessibilityRole="image" style={{ height: height + axisFont + 12 }}>
        {width > 0 ? (
          <Svg width={width} height={height + axisFont + 12}>
            {ticks.map((tk) => (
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
              return (
                <G key={col.key} opacity={dim ? 0.45 : 1}>
                  {col.empty ? <Rect x={x} y={height - 2} width={barW} height={2} rx={1} fill={c.line} /> : null}
                  {col.segments.map((s, j) => {
                    const h = (s.value / max) * plotH;
                    const rect = <Rect key={j} x={x} y={height - acc - h} width={barW} height={Math.max(0, h)} fill={s.color} rx={j === col.segments.length - 1 ? Math.min(3, barW / 3) : 0} />;
                    acc += h;
                    return rect;
                  })}
                  {i % labelEvery === 0 ? (
                    <SvgText x={x + barW / 2} y={height + axisFont + 5} fontSize={axisFont} fontFamily={fonts.medium} fill={c.ink3} textAnchor="middle">
                      {col.label}
                    </SvgText>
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

export interface LinePoint {
  x: number;
  y: number;
  label: string;
}

/** Weight over time: thin raw points, the moving average as the main line. */
export function TrendChart({ points, average, height = 180, format }: { points: LinePoint[]; average: LinePoint[]; height?: number; format: (v: number) => string }) {
  const { c } = useTheme();
  const { axisFont, axisW } = useAxis();
  const [width, setWidth] = useState(0);
  const { minX, maxX, minY, maxY } = useMemo(() => {
    const xs = points.map((p) => p.x);
    const ys = [...points, ...average].map((p) => p.y);
    const lo = Math.min(...ys);
    const hi = Math.max(...ys);
    const pad = Math.max(0.5, (hi - lo) * 0.15);
    return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: lo - pad, maxY: hi + pad };
  }, [points, average]);
  if (points.length === 0) return null;
  const plotW = Math.max(1, width - axisW - 8);
  const sx = (x: number) => axisW + (maxX === minX ? plotW / 2 : ((x - minX) / (maxX - minX)) * plotW);
  const sy = (y: number) => 8 + (1 - (y - minY) / (maxY - minY || 1)) * (height - 16);
  const path = (list: LinePoint[]) => list.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ');
  const ticks = [minY + (maxY - minY) * 0.15, (minY + maxY) / 2, maxY - (maxY - minY) * 0.15];
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: height + axisFont + 10 }} accessibilityRole="image">
      {width > 0 ? (
        <Svg width={width} height={height + axisFont + 10}>
          {ticks.map((tk) => (
            <G key={tk}>
              <Line x1={axisW} x2={width} y1={sy(tk)} y2={sy(tk)} stroke={c.lineSoft} />
              <SvgText x={axisW - 6} y={sy(tk) + 4} fontSize={axisFont} fontFamily={fonts.medium} fill={c.ink3} textAnchor="end">
                {format(tk)}
              </SvgText>
            </G>
          ))}
          {points.map((p) => (
            <Circle key={`p${p.x}-${p.y}`} cx={sx(p.x)} cy={sy(p.y)} r={2.5} fill={c.ink3} />
          ))}
          {average.length > 1 ? <Path d={path(average)} stroke={c.semola} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" /> : null}
          <SvgText x={axisW} y={height + axisFont + 6} fontSize={axisFont} fontFamily={fonts.medium} fill={c.ink3}>
            {points[0].label}
          </SvgText>
          <SvgText x={width - 4} y={height + axisFont + 6} fontSize={axisFont} fontFamily={fonts.medium} fill={c.ink3} textAnchor="end">
            {points[points.length - 1].label}
          </SvgText>
        </Svg>
      ) : null}
    </View>
  );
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
