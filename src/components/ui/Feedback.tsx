import { CircleAlert, Info, TriangleAlert, WifiOff, type LucideIcon } from 'lucide-react-native';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, FadeOutDown, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useToastStore } from '@/stores/toast';
import { useTheme } from '@/theme';
import { Button } from './Button';
import { Tap } from './Tap';
import { Txt } from './Txt';

/** Skeleton block with a slow pulse (static when Remove animations is on). */
export function Skeleton({ width = '100%', height = 16, radius: r, style }: { width?: DimensionValue; height?: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const { c, radius, reduceMotion } = useTheme();
  const o = useSharedValue(0.55);
  useEffect(() => {
    if (!reduceMotion) o.set(withRepeat(withTiming(1, { duration: 900 }), -1, true));
  }, [o, reduceMotion]);
  const s = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ width, height, borderRadius: r ?? radius.sm, backgroundColor: c.skeletonHighlight }, s, style]} />;
}

export function EmptyState({ icon: Icon, title, body, action, style }: { icon?: LucideIcon; title: string; body?: string; action?: { label: string; onPress: () => void }; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <View style={[styles.empty, style]}>
      {Icon ? (
        <View style={[styles.emptyIcon, { backgroundColor: c.surface2 }]}>
          <Icon size={26} color={c.ink2} strokeWidth={1.8} />
        </View>
      ) : null}
      <Txt variant="title" align="center">
        {title}
      </Txt>
      {body ? (
        <Txt variant="body" tone="ink2" align="center" style={styles.emptyBody}>
          {body}
        </Txt>
      ) : null}
      {action ? <Button label={action.label} variant="tonal" onPress={action.onPress} style={styles.emptyAction} /> : null}
    </View>
  );
}

/** Inline notice: info (neutral), warning (check this), error, offline. */
export function Notice({
  tone = 'info',
  text,
  detail,
  children,
  action,
  style,
}: {
  tone?: 'info' | 'warning' | 'error' | 'offline';
  text?: string;
  /** Short technical reason from a service (model, HTTP status, message), shown small and selectable. */
  detail?: string | null;
  children?: ReactNode;
  action?: { label: string; onPress: () => void };
  style?: StyleProp<ViewStyle>;
}) {
  const { c, radius } = useTheme();
  const map = {
    info: { bg: c.surface2, fg: c.ink2, icon: Info },
    warning: { bg: c.warningSoft, fg: c.warning, icon: TriangleAlert },
    error: { bg: c.errorSoft, fg: c.error, icon: CircleAlert },
    offline: { bg: c.surface2, fg: c.ink2, icon: WifiOff },
  }[tone];
  const Icon = map.icon;
  return (
    <View style={[styles.notice, { backgroundColor: map.bg, borderRadius: radius.md }, style]} accessibilityRole={tone === 'error' ? 'alert' : undefined}>
      <Icon size={18} color={map.fg} strokeWidth={2} style={styles.noticeIcon} />
      <View style={styles.flex}>
        {text ? (
          <Txt variant="bodySmall" color={tone === 'info' || tone === 'offline' ? c.ink2 : c.ink}>
            {text}
          </Txt>
        ) : null}
        {detail ? (
          <Txt variant="caption" tone="ink3" selectable style={styles.noticeDetail}>
            {detail}
          </Txt>
        ) : null}
        {children}
      </View>
      {action ? (
        <Tap onPress={action.onPress} ripple={false} hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }} style={styles.noticeAction} accessibilityLabel={action.label}>
          <Txt variant="label" color={c.semolaText}>
            {action.label}
          </Txt>
        </Tap>
      ) : null}
    </View>
  );
}

/** Snackbar host (bottom of the app, above navigation). */
export function SnackbarHost({ bottomOffset = 0 }: { bottomOffset?: number }) {
  const { c, radius } = useTheme();
  const insets = useSafeAreaInsets();
  const current = useToastStore((s) => s.current);
  const dismiss = useToastStore((s) => s.dismiss);

  useEffect(() => {
    if (!current) return;
    const id = current.id;
    const timer = setTimeout(() => dismiss(id), current.durationMs);
    return () => clearTimeout(timer);
  }, [current, dismiss]);

  if (!current) return null;
  return (
    <View pointerEvents="box-none" style={[styles.snackWrap, { bottom: insets.bottom + 12 + bottomOffset }]}>
      <Animated.View
        key={current.id}
        entering={FadeInDown.duration(200)}
        exiting={FadeOutDown.duration(150)}
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        style={[styles.snack, { backgroundColor: current.tone === 'error' ? c.errorSoft : c.plateBg, borderRadius: radius.md }]}
      >
        <Txt variant="bodySmall" color={current.tone === 'error' ? c.ink : c.plateInk} style={styles.flex}>
          {current.message}
        </Txt>
        {current.action ? (
          <Tap
            onPress={() => {
              current.action?.onPress();
              dismiss(current.id);
            }}
            ripple={false}
            style={styles.snackAction}
            accessibilityLabel={current.action.label}
          >
            <Txt variant="bodyStrong" color={current.tone === 'error' ? c.error : c.plateInk} numberOfLines={1}>
              {current.action.label}
            </Txt>
          </Tap>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  empty: { alignItems: 'center', paddingHorizontal: 32, paddingVertical: 32, gap: 8 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  emptyBody: { maxWidth: 320 },
  emptyAction: { marginTop: 12 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', padding: 12, gap: 10 },
  noticeIcon: { marginTop: 1 },
  noticeAction: { minHeight: 32, justifyContent: 'center' },
  noticeDetail: { marginTop: 4 },
  snackWrap: { position: 'absolute', left: 12, right: 12 },
  snack: { minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 8, paddingVertical: 8, gap: 8 },
  snackAction: { minHeight: 48, minWidth: 64, flexShrink: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
});
