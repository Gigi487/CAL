import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import type { EntrySource } from '@/types/domain';
import { useTheme } from '@/theme';
import { Tap } from './Tap';
import { Txt } from './Txt';

export interface ListRowProps {
  title: string;
  subtitle?: string | null;
  icon?: LucideIcon;
  iconColor?: string;
  value?: string | null;
  trailing?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  chevron?: boolean;
  danger?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/** Material list item: leading icon, one or two lines, trailing value or control. */
export function ListRow({ title, subtitle, icon: Icon, iconColor, value, trailing, onPress, onLongPress, chevron, danger, style, accessibilityLabel }: ListRowProps) {
  const { c } = useTheme();
  const content = (
    <>
      {Icon ? (
        <View style={styles.leading}>
          <Icon size={22} color={danger ? c.error : (iconColor ?? c.ink2)} strokeWidth={1.9} />
        </View>
      ) : null}
      <View style={styles.text}>
        <Txt variant="bodyStrong" color={danger ? c.error : c.ink} numberOfLines={1}>
          {title}
        </Txt>
        {subtitle ? (
          <Txt variant="bodySmall" tone="ink2" numberOfLines={2}>
            {subtitle}
          </Txt>
        ) : null}
      </View>
      {value ? (
        <Txt variant="body" tone="ink2" tabular numberOfLines={1} style={styles.value}>
          {value}
        </Txt>
      ) : null}
      {trailing}
      {chevron ? <ChevronRight size={20} color={c.ink3} /> : null}
    </>
  );
  if (!onPress && !onLongPress) return <View style={[styles.row, style]}>{content}</View>;
  return (
    <Tap onPress={onPress} onLongPress={onLongPress} scale={1} style={[styles.row, style]} accessibilityLabel={accessibilityLabel ?? title}>
      {content}
    </Tap>
  );
}

/**
 * Provenance as line form, not colour (readable without colour vision):
 * label = solid bar, database = thin line, calculated = double line,
 * estimated = dashed, manual = dotted, label_ai = solid bar with a gap.
 */
export function ProvenanceMark({ source, width = 18, color }: { source: EntrySource | null | undefined; width?: number; color?: string }) {
  const { c } = useTheme();
  const stroke = color ?? c.ink2;
  const h = 10;
  const mid = h / 2;
  let lines: ReactNode;
  switch (source) {
    case 'label':
      lines = <Line x1={1.5} y1={mid} x2={width - 1.5} y2={mid} stroke={stroke} strokeWidth={4} strokeLinecap="round" />;
      break;
    case 'label_ai':
      lines = (
        <>
          <Line x1={0} y1={mid} x2={width * 0.42} y2={mid} stroke={stroke} strokeWidth={3} strokeLinecap="round" />
          <Line x1={width * 0.62} y1={mid} x2={width} y2={mid} stroke={stroke} strokeWidth={3} strokeLinecap="round" />
        </>
      );
      break;
    case 'database':
      lines = <Line x1={0} y1={mid} x2={width} y2={mid} stroke={stroke} strokeWidth={1} />;
      break;
    case 'calculated':
      lines = (
        <>
          <Line x1={0} y1={mid - 2} x2={width} y2={mid - 2} stroke={stroke} strokeWidth={1.2} />
          <Line x1={0} y1={mid + 2} x2={width} y2={mid + 2} stroke={stroke} strokeWidth={1.2} />
        </>
      );
      break;
    case 'estimated':
      lines = <Line x1={0} y1={mid} x2={width} y2={mid} stroke={stroke} strokeWidth={2} strokeDasharray="3 3" />;
      break;
    case 'manual':
    case 'quick_add':
      lines = <Line x1={1} y1={mid} x2={width} y2={mid} stroke={stroke} strokeWidth={2.2} strokeDasharray="0.1 4" strokeLinecap="round" />;
      break;
    default:
      return <View style={{ width, height: h }} />;
  }
  return (
    <Svg width={width} height={h} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {lines}
    </Svg>
  );
}

/** Progress bar on the shared rail: every bar starts at the same x. */
export function Rail({ ratio, color, height = 8, track, style }: { ratio: number; color: string; height?: number; track?: string; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const clamped = Math.max(0, Math.min(1, ratio));
  return (
    <View style={[{ height, borderRadius: height / 2, backgroundColor: track ?? c.surface2, overflow: 'hidden' }, style]} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(ratio * 100) }}>
      <View style={{ width: `${clamped * 100}%`, height, borderRadius: height / 2, backgroundColor: color }} />
      {ratio > 1 ? <View style={[styles.overMark, { backgroundColor: c.ink, height }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: 20, paddingVertical: 10, gap: 16 },
  leading: { width: 24, alignItems: 'center' },
  text: { flex: 1, gap: 2 },
  value: { maxWidth: 160 },
  overMark: { position: 'absolute', right: 0, top: 0, width: 3 },
});
