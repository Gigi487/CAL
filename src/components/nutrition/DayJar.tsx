import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Line, Path } from 'react-native-svg';
import { useT } from '@/i18n';
import { useFormat } from '@/hooks/useFormat';
import { useTheme } from '@/theme';
import { Txt } from '@/components/ui';

export interface DayJarProps {
  proteinKcal: number;
  carbsKcal: number;
  fatKcal: number;
  targetKcal: number;
  width?: number;
  height?: number;
  /** Compact jars (diary header, progress shelf) skip the target label. */
  compact?: boolean;
}

const BORDER = 1.5;
/** Height of the band that carries the goal line and, on full-size jars, its tag. */
const GOAL_BAND = 20;
/** Spacing of the diagonal hatch over the energy past the goal. */
const HATCH_STEP = 7;
/** Clear space between the goal tag and the dashes on either side. */
const TAG_GAP = 4;

/**
 * The signature of the app: the day as a pantry jar. Energy from each macro stacks
 * bottom-up (bresaola protein, semola carbohydrate, olio fat) toward the dashed goal
 * line, which carries the goal as a tag. Energy past the goal keeps its layer colours
 * under a diagonal hatch, and the line turns dark where it crosses the fill: stated,
 * never alarmed. When an entry is added the new layers pour in and settle with a spring.
 */
export function DayJar({ proteinKcal, carbsKcal, fatKcal, targetKcal, width = 112, height = 206, compact }: DayJarProps) {
  const { c, radius, motion, reduceMotion } = useTheme();
  const { t } = useT();
  const { energy } = useFormat();
  const [tagW, setTagW] = useState<number | null>(null);
  const inner = height - BORDER * 2;
  const innerW = width - BORDER * 2;
  const total = proteinKcal + carbsKcal + fatKcal;
  const hasGoal = targetKcal > 0;
  const over = hasGoal && total > targetKcal;
  const scaleMax = Math.max(targetKcal * 1.12, total * 1.04, 1);
  const px = (kcal: number) => (kcal / scaleMax) * inner;

  const p = useSharedValue(0);
  const cb = useSharedValue(0);
  const f = useSharedValue(0);
  // The goal starts in place; it only moves when a day past the goal rescales the jar.
  const g = useSharedValue(px(Math.max(0, targetKcal)));

  useEffect(() => {
    const anim = (v: number) => (reduceMotion ? withTiming(v, { duration: 0 }) : withSpring(v, motion.pour));
    p.set(anim(px(proteinKcal)));
    cb.set(anim(px(carbsKcal)));
    f.set(anim(px(fatKcal)));
    g.set(anim(px(Math.max(0, targetKcal))));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proteinKcal, carbsKcal, fatKcal, targetKcal, scaleMax, reduceMotion]);

  const pStyle = useAnimatedStyle(() => ({ height: Math.max(0, p.value), bottom: 0 }));
  const cStyle = useAnimatedStyle(() => ({ height: Math.max(0, cb.value), bottom: Math.max(0, p.value) }));
  const fStyle = useAnimatedStyle(() => ({ height: Math.max(0, f.value), bottom: Math.max(0, p.value) + Math.max(0, cb.value) }));
  // From the goal line to the top of the fill: zero while the day is under its goal.
  const excessStyle = useAnimatedStyle(() => {
    const top = Math.max(0, p.value) + Math.max(0, cb.value) + Math.max(0, f.value);
    return { bottom: g.value, height: Math.max(0, top - g.value) };
  });
  const goalStyle = useAnimatedStyle(() => ({ bottom: g.value - GOAL_BAND / 2 }));

  // 45° strokes across the whole interior; the excess band clips them to its height.
  const hatch = useMemo(() => {
    let d = '';
    for (let x = -inner; x < innerW; x += HATCH_STEP) d += `M${x},${inner}L${x + inner},0`;
    return d;
  }, [inner, innerW]);

  const r = compact ? radius.md : radius.xl + 2;
  // Inside the fill the line is drawn in the ink used on the macro colours, so it stays visible.
  const lineColor = over ? c.onAccent : c.ink;
  const lineProps = { stroke: lineColor, strokeOpacity: over ? 0.85 : 0.75, strokeWidth: 1.5, strokeDasharray: '5 4' } as const;
  // Each half of the line starts its dashes at the tag, so both sides break evenly around it.
  const tagLeft = tagW != null ? (innerW - tagW) / 2 - TAG_GAP : null;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('home.jarLabel', { p: Math.round(proteinKcal), c: Math.round(carbsKcal), f: Math.round(fatKcal), goal: Math.round(targetKcal) })}
      style={[styles.jar, { width, height, borderRadius: r, borderColor: c.line, backgroundColor: c.surface1 }]}
    >
      <Animated.View style={[styles.layer, { backgroundColor: c.bresaola }, pStyle]} />
      <Animated.View style={[styles.layer, { backgroundColor: c.semola }, cStyle]} />
      <Animated.View style={[styles.layer, { backgroundColor: c.olio }, fStyle]} />
      {hasGoal ? (
        <>
          <Animated.View style={[styles.excess, excessStyle]} pointerEvents="none">
            <Svg width={innerW} height={inner} style={styles.hatch}>
              <Path d={hatch} stroke={c.onAccent} strokeOpacity={0.3} strokeWidth={1.5} />
            </Svg>
          </Animated.View>
          <Animated.View style={[styles.goal, goalStyle]} pointerEvents="none">
            <Svg width={innerW} height={2} style={styles.goalLine}>
              {compact || tagLeft == null ? (
                <Line x1={0} y1={1} x2={innerW} y2={1} {...lineProps} />
              ) : (
                <>
                  <Line x1={tagLeft} y1={1} x2={0} y2={1} {...lineProps} />
                  <Line x1={innerW - tagLeft} y1={1} x2={innerW} y2={1} {...lineProps} />
                </>
              )}
            </Svg>
            {!compact ? (
              <View onLayout={(e) => setTagW(e.nativeEvent.layout.width)} style={[styles.tag, { backgroundColor: c.surface1, borderRadius: radius.sm / 2 }]}>
                <Txt variant="caption" tone="ink2" tabular numberOfLines={1} maxFontSizeMultiplier={1.3}>
                  {energy(targetKcal).value}
                </Txt>
              </View>
            ) : null}
          </Animated.View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  jar: { borderWidth: BORDER, overflow: 'hidden' },
  layer: { position: 'absolute', left: 0, right: 0 },
  excess: { position: 'absolute', left: 0, right: 0, overflow: 'hidden' },
  hatch: { position: 'absolute', left: 0, bottom: 0 },
  goal: { position: 'absolute', left: 0, right: 0, height: GOAL_BAND, alignItems: 'center', justifyContent: 'center' },
  goalLine: { position: 'absolute', left: 0, top: GOAL_BAND / 2 - 1 },
  tag: { height: GOAL_BAND, paddingHorizontal: 6, justifyContent: 'center' },
});
