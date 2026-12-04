import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme';
import { Tap } from './Tap';
import { Txt } from './Txt';

type Variant = 'filled' | 'tonal' | 'outlined' | 'text' | 'danger' | 'dangerText';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  icon?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
  size?: 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
  testID?: string;
}

/** Material 3 buttons (filled / tonal / outlined / text) in the Dispensa palette. */
export function Button({ label, onPress, variant = 'filled', icon: Icon, loading, disabled, size = 'md', style, accessibilityHint, testID }: ButtonProps) {
  const { c, radius } = useTheme();
  const palette: Record<Variant, { bg: string; fg: string; border?: string }> = {
    filled: { bg: c.semola, fg: c.onAccent },
    tonal: { bg: c.surface2, fg: c.ink },
    outlined: { bg: 'transparent', fg: c.semolaText, border: c.line },
    text: { bg: 'transparent', fg: c.semolaText },
    danger: { bg: c.errorSoft, fg: c.error },
    /** A destructive action that a confirmation follows: paprika label, no fill. */
    dangerText: { bg: 'transparent', fg: c.error },
  };
  const p = palette[variant];
  const height = size === 'lg' ? 56 : 48;
  return (
    <Tap
      testID={testID}
      onPress={onPress}
      disabled={disabled || loading}
      haptic={variant === 'filled' ? 'light' : null}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={[
        styles.base,
        {
          height,
          backgroundColor: p.bg,
          borderRadius: radius.pill,
          borderWidth: p.border ? 1 : 0,
          borderColor: p.border,
          paddingHorizontal: variant === 'text' || variant === 'dangerText' ? 12 : 22,
        },
        style,
      ]}
    >
      <View style={styles.row}>
        {loading ? (
          <ActivityIndicator size="small" color={p.fg} />
        ) : Icon ? (
          <Icon size={20} color={p.fg} strokeWidth={2} />
        ) : null}
        <Txt variant={size === 'lg' ? 'title' : 'label'} color={p.fg} numberOfLines={1} style={size === 'lg' ? null : styles.labelMd}>
          {label}
        </Txt>
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', minWidth: 64 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  labelMd: { fontSize: 15, lineHeight: 20 },
});
