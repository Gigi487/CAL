import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { FadeIn, useSharedValue } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/theme';
import { fonts } from '@/theme/tokens';
import { niceRange } from '@/utils/number';

export interface WeightChartPoint {
  key: string;
  /** Day number (days since the epoch): the x axis is time, not the order of the weighings. */
  x: number;
  y: number;
}

export interface WeightChartTick {
  /** Day number of the tick. */
  x: number;
  primary: string;
  secondary?: string | null;
  /** The lower line shows only where the group changes from the kept tick before (month, year). */
  group?: string;
  /** Today: always kept, set in strong ink. */
  strong?: boolean;
}

/** Room above the top gridline and below the lowest, so labels and dots are not clipped. */
const TOP = 10;
const BOTTOM = 10;
/** Horizontal room inside the plot so the first and last dots clear its edges. */
const INSET = 8;

/**
 * Monotone cubic path (Fritsch–Carlson) through points sorted by x: smooth, and it never
 * swings above or below the values it joins, so the curve shows no weight nobody had.
 */
function monotonePath(pts: { X: number; Y: number }[]): string {
  const n = pts.length;
  if (n < 2) return '';
  const f = (v: number) => v.toFixed(1);
  if (n === 2) return `M${f(pts[0].X)},${f(pts[0].Y)}L${f(pts[1].X)},${f(pts[1].Y)}`;
  const dx: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(pts[i + 1].X - pts[i].X);
    m.push(dx[i] === 0 ? 0 : (pts[i + 1].Y - pts[i].Y) / dx[i]);
  }
  const t: number[] = [m[0]];
  for (let i = 1; i < n - 1; i++) {
    if (m[i - 1] * m[i] <= 0) t.push(0);
    else {
      const w1 = 2 * dx[i] + dx[i - 1];
      const w2 = dx[i] + 2 * dx[i - 1];
      t.push((w1 + w2) / (w1 / m[i - 1] + w2 / m[i]));
    }
  }
  t.push(m[n - 2]);
  let d = `M${f(pts[0].X)},${f(pts[0].Y)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += `C${f(pts[i].X + h)},${f(pts[i].Y + t[i] * h)} ${f(pts[i + 1].X - h)},${f(pts[i + 1].Y - t[i + 1] * h)} ${f(pts[i + 1].X)},${f(pts[i + 1].Y)}`;
  }
  return d;
}

/**
 * Which time ticks to draw: today first, then the others from the most recent backwards,
 * each kept only if it clears those already placed; the group label (month, year) shows
 * where it changes along the kept ticks. `at` is the tick's position across the plot (0..1).
 */
function layoutTicks(ticks: WeightChartTick[], at: (x: number) => number, plotW: number, axisFont: number) {
  if (plotW <= 1) return [];
  const textW = (text?: string | null) => (text ? text.length * axisFont * 0.62 : 0);
  const candidates = ticks
    .map((tk) => ({ tk, at: at(tk.x), w: Math.max(textW(tk.primary), textW(tk.secondary)) }))
    .filter((c) => c.at >= -0.001 && c.at <= 1.001)
    .sort((a, b) => Number(!!b.tk.strong) - Number(!!a.tk.strong) || b.tk.x - a.tk.x);
  const kept: typeof candidates = [];
  for (const cand of candidates) {
    if (kept.every((k) => Math.abs(k.at - cand.at) * plotW >= (k.w + cand.w) / 2 + 10)) kept.push(cand);
  }
  kept.sort((a, b) => a.tk.x - b.tk.x);
  let lastGroup: string | undefined;
  return kept.map(({ tk, at: pos, w }) => {
    const showSecondary = tk.group == null || tk.group !== lastGroup;
    if (tk.group != null) lastGroup = tk.group;
    return { x: tk.x, at: pos, primary: tk.primary, secondary: showSecondary ? (tk.secondary ?? null) : null, w, strong: !!tk.strong };
  });
}

/**
 * "Il tracciato": weight over a real time axis. The semola line passes through every
 * weighing, in order (broken across long pauses), each weighing a dot on it while there is
 * room for dots, the last one ringed: it is the figure the plate above reads out. Touching
 * or dragging along the plot snaps to the nearest weighing with a haptic tick and hands it
 * to `onSelect`, so the plate can show it; touching the selected weighing again lets it go.
 * Values sit on the right edge.
 */
export function WeightChart({
  points,
  gapDays,
  domain,
  ticks,
  selectedKey,
  onSelect,
  minSpan = 1,
  height = 220,
  format,
  accessibilityLabel,
  accessibilityValue,
  accessibilityHint,
}: {
  /** Weighings in chronological order. */
  points: WeightChartPoint[];
  /** A pause longer than this many days between weighings breaks the line. */
  gapDays: number;
  domain: [number, number];
  ticks: WeightChartTick[];
  selectedKey: string | null;
  onSelect: (key: string | null) => void;
  /** Smallest value range the axis shows (the screen passes 2 kg), so a flat month is not drawn as a mountain range. */
  minSpan?: number;
  height?: number;
  format: (v: number) => string;
  accessibilityLabel: string;
  accessibilityValue: string;
  accessibilityHint?: string;
}) {
  const { c, motion, reduceMotion } = useTheme();
  const { fontScale } = useWindowDimensions();
  const axisFont = 12 * Math.min(Math.max(fontScale, 1), 1.3);
  const [width, setWidth] = useState(0);

  const scale = useMemo(() => {
    const ys = points.map((p) => p.y);
    return niceRange(Math.min(...ys), Math.max(...ys), minSpan);
  }, [points, minSpan]);
  const runs = useMemo(() => {
    const out: WeightChartPoint[][] = [];
    for (const p of points) {
      const run = out[out.length - 1];
      const prev = run?.[run.length - 1];
      if (prev && p.x - prev.x <= gapDays) run.push(p);
      else out.push([p]);
    }
    return out;
  }, [points, gapDays]);
  const lone = useMemo(() => new Set(runs.filter((r) => r.length === 1).map((r) => r[0].key)), [runs]);
  const labelW = Math.max(...scale.ticks.map((tk) => format(tk).length)) * axisFont * 0.62;
  const axisW = Math.ceil(labelW + 12);
  const plotRight = Math.max(INSET * 2 + 1, width - axisW);
  const plotW = plotRight - INSET * 2;
  const [x0, x1] = domain;
  const at = (x: number) => (x1 <= x0 ? 1 : (x - x0) / (x1 - x0));
  const sx = (x: number) => INSET + at(x) * plotW;
  const sy = (y: number) => TOP + (1 - (y - scale.min) / (scale.max - scale.min || 1)) * (height - TOP - BOTTOM);
  const plotBottom = height - BOTTOM;
  const tickArea = axisFont * 2 + 14;
  const kept = layoutTicks(ticks, at, plotW, axisFont);

  const sel = selectedKey != null ? (points.find((p) => p.key === selectedKey) ?? null) : null;
  const last = points[points.length - 1] ?? null;
  // A dot per weighing while they stand apart; packed tighter, the line alone carries them.
  const avgGapDays = points.length > 1 ? (points[points.length - 1].x - points[0].x) / (points.length - 1) : Infinity;
  const spacing = x1 <= x0 ? Infinity : (avgGapDays / (x1 - x0)) * plotW;
  const showDots = spacing >= 9;
  // Hundreds of weighings a few dp apart: a finer stroke, so the swings read as texture around the direction.
  const stroke = spacing >= 4 ? 2.5 : 1.5;

  // Pixel x of each weighing, for snapping a touch to the nearest one.
  // The weighing the current drag rests on, so the haptic ticks once per weighing.
  const dragKey = useSharedValue<string | null>(null);
  const pixelXs = useMemo(() => points.map((p) => INSET + (x1 <= x0 ? 1 : (p.x - x0) / (x1 - x0)) * plotW), [points, x0, x1, plotW]);
  const gesture = useMemo(() => {
    const nearest = (locX: number) => {
      let best = -1;
      pixelXs.forEach((x, i) => {
        if (best < 0 || Math.abs(x - locX) < Math.abs(pixelXs[best] - locX)) best = i;
      });
      return best < 0 ? null : points[best];
    };
    const drag = (locX: number) => {
      const p = nearest(locX);
      if (!p || p.key === dragKey.get()) return;
      dragKey.set(p.key);
      onSelect(p.key);
      void Haptics.selectionAsync();
    };
    const pan = Gesture.Pan()
      .runOnJS(true)
      .activeOffsetX([-6, 6])
      .failOffsetY([-12, 12])
      .onStart((e) => {
        dragKey.set(selectedKey);
        drag(e.x);
      })
      .onUpdate((e) => drag(e.x));
    const tap = Gesture.Tap()
      .runOnJS(true)
      .maxDistance(12)
      .onEnd((e, success) => {
        const p = success ? nearest(e.x) : null;
        if (!p) return;
        onSelect(p.key === selectedKey ? null : p.key);
        void Haptics.selectionAsync();
      });
    return Gesture.Race(pan, tap);
  }, [pixelXs, points, selectedKey, onSelect, dragKey]);

  const step = (dir: 1 | -1) => {
    if (points.length === 0) return;
    const i = sel ? points.indexOf(sel) : -1;
    const next = i < 0 ? points.length - 1 : Math.min(points.length - 1, Math.max(0, i + dir));
    onSelect(points[next].key);
  };

  return (
    <GestureDetector gesture={gesture}>
      <View
        collapsable={false}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{ height: height + tickArea }}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={accessibilityLabel}
        accessibilityValue={{ text: accessibilityValue }}
        accessibilityHint={accessibilityHint}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      >
        {width > 0 ? (
          <Animated.View key={`${x0}-${x1}`} entering={reduceMotion ? undefined : FadeIn.duration(motion.base)}>
            <Svg width={width} height={height + tickArea}>
              {scale.ticks.map((tk) => (
                <G key={`y${tk}`}>
                  <Line x1={0} x2={plotRight} y1={sy(tk)} y2={sy(tk)} stroke={c.lineSoft} strokeWidth={1} />
                  <SvgText x={width} y={sy(tk) + axisFont / 3} fontSize={axisFont} fontFamily={fonts.medium} fill={c.ink3} textAnchor="end">
                    {format(tk)}
                  </SvgText>
                </G>
              ))}
              {kept.map((tk) => {
                const x = INSET + tk.at * plotW;
                // Centred under its day, but never past the chart's edges.
                const tx = Math.min(Math.max(x, tk.w / 2), width - tk.w / 2);
                const color = tk.strong ? c.ink : c.ink3;
                const font = tk.strong ? fonts.bold : fonts.medium;
                return (
                  <G key={`x${tk.x}`}>
                    <Line x1={x} x2={x} y1={plotBottom} y2={plotBottom + 4} stroke={c.line} strokeWidth={1} />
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
              {sel ? <Line x1={sx(sel.x)} x2={sx(sel.x)} y1={TOP - 6} y2={plotBottom} stroke={c.ink3} strokeWidth={1} /> : null}
              {runs.map((run, i) =>
                run.length > 1 ? (
                  <Path
                    key={`run${i}`}
                    d={monotonePath(run.map((p) => ({ X: sx(p.x), Y: sy(p.y) })))}
                    stroke={c.semola}
                    strokeWidth={stroke}
                    fill="none"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    opacity={sel ? 0.5 : 1}
                  />
                ) : null,
              )}
              {points.map((p) =>
                // A weighing alone in its run has no line through it, so it keeps its dot.
                showDots || lone.has(p.key) ? (
                  <Circle key={p.key} cx={sx(p.x)} cy={sy(p.y)} r={3.5} fill={c.semola} stroke={c.ground} strokeWidth={1.5} opacity={sel && sel.key !== p.key ? 0.5 : 1} />
                ) : null,
              )}
              {last ? <Circle cx={sx(last.x)} cy={sy(last.y)} r={5.5} fill={c.semola} stroke={c.ground} strokeWidth={2} opacity={sel && sel.key !== last.key ? 0.5 : 1} /> : null}
              {sel ? <Circle cx={sx(sel.x)} cy={sy(sel.y)} r={5.5} fill={c.ink} stroke={c.ground} strokeWidth={2} /> : null}
            </Svg>
          </Animated.View>
        ) : null}
      </View>
    </GestureDetector>
  );
}
