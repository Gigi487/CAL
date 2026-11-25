import { Check, type LucideIcon } from 'lucide-react-native';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme';
import { Tap } from './Tap';
import { Txt } from './Txt';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: LucideIcon;
  dotColor?: string;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
}

/** Material filter/assist chip: 32 dp visual height inside a 48 dp touch target. */
export function Chip({ label, selected, onPress, icon: Icon, dotColor, style, disabled }: ChipProps) {
  const { c, radius } = useTheme();
  return (
    <Tap
      onPress={onPress}
      haptic="selection"
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={[styles.touch, style]}
      ripple={false}
    >
      <View
        style={[
          styles.chip,
          {
            borderRadius: radius.sm,
            backgroundColor: selected ? c.accentSoft : 'transparent',
            borderColor: selected ? c.accentSoft : c.line,
          },
        ]}
      >
        {selected ? <Check size={16} color={c.semolaText} strokeWidth={2.2} /> : Icon ? <Icon size={16} color={c.ink2} strokeWidth={2} /> : null}
        {dotColor ? <View style={[styles.dot, { backgroundColor: dotColor }]} /> : null}
        <Txt variant="label" color={selected ? c.semolaText : c.ink} numberOfLines={1}>
          {label}
        </Txt>
      </View>
    </Tap>
  );
}

/**
 * Horizontally scrolling chips. Inside a padded block pass `bleed` (the block's padding) so
 * the row still scrolls to the screen edge instead of being clipped at the gutter.
 */
export function ChipRow({ children, style, bleed = 0 }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; bleed?: number }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={bleed ? { marginHorizontal: -bleed } : undefined}
      contentContainerStyle={[styles.row, style, bleed ? { paddingHorizontal: bleed } : null]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  touch: { minHeight: 48, justifyContent: 'center' },
  chip: { height: 34, paddingHorizontal: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 2 },
  row: { gap: 8, paddingHorizontal: 20, alignItems: 'center' },
});
