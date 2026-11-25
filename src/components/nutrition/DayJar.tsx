import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';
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

/**
 * The signature of the app: the day as a pantry jar. Energy from each macro stacks
 * bottom-up (bresaola protein, semola carbohydrate, olio fat) toward the dashed goal
 * line. When an entry is added the new layers pour in and settle with a spring.
 */
export function DayJar({ proteinKcal, carbsKcal, fatKcal, targetKcal, width = 112, height = 206, compact }: DayJarProps) {
  const { c, radius, motion, reduceMotion } = useTheme();
  const { t } = useT();
  const { num } = useFormat();
  const inner = height - BORDER * 2;
  const total = proteinKcal + carbsKcal + fatKcal;
  const scaleMax = Math.max(targetKcal * 1.12, total * 1.04, 1);
  const px = (kcal: number) => (kcal / scaleMax) * inner;

  const p = useSharedValue(0);
  const cb = useSharedValue(0);
  const f = useSharedValue(0);

  useEffect(() => {
    const anim = (v: number) => (reduceMotion ? withTiming(v, { duration: 0 }) : withSpring(v, motion.pour));
    p.set(anim(px(proteinKcal)));
    cb.set(anim(px(carbsKcal)));
    f.set(anim(px(fatKcal)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [proteinKcal, carbsKcal, fatKcal, scaleMax, reduceMotion]);

  const pStyle = useAnimatedStyle(() => ({ height: Math.max(0, p.value), bottom: 0 }));
  const cStyle = useAnimatedStyle(() => ({ height: Math.max(0, cb.value), bottom: Math.max(0, p.value) }));
  const fStyle = useAnimatedStyle(() => ({ height: Math.max(0, f.value), bottom: Math.max(0, p.value) + Math.max(0, cb.value) }));

  const targetY = inner - px(targetKcal);
  const r = compact ? radius.md : radius.xl + 2;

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
      {targetKcal > 0 ? (
        <View style={[styles.target, { top: targetY - 1 }]} pointerEvents="none">
          <Svg width={width} height={2}>
            <Line x1={0} y1={1} x2={width} y2={1} stroke={c.ink} strokeOpacity={0.75} strokeWidth={1.5} strokeDasharray="5 4" />
          </Svg>
          {!compact ? (
            <Txt variant="caption" tone="ink2" tabular style={styles.targetLabel}>
              {num(targetKcal)}
            </Txt>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  jar: { borderWidth: BORDER, overflow: 'hidden' },
  layer: { position: 'absolute', left: 0, right: 0 },
  target: { position: 'absolute', left: 0, right: 0, height: 2 },
  targetLabel: { position: 'absolute', right: 8, top: -19 },
});
