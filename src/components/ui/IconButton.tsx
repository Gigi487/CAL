import type { LucideIcon } from 'lucide-react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '@/theme';
import { Tap } from './Tap';

export interface IconButtonProps {
  icon: LucideIcon;
  onPress?: () => void;
  label: string;
  color?: string;
  tone?: 'plain' | 'tonal' | 'filled';
  size?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  selected?: boolean;
}

/** 48 dp touch target, 24 dp icon (Material). */
export function IconButton({ icon: Icon, onPress, label, color, tone = 'plain', size = 48, disabled, style, selected }: IconButtonProps) {
  const { c } = useTheme();
  const bg = tone === 'filled' ? c.semola : tone === 'tonal' || selected ? c.surface2 : 'transparent';
  const fg = color ?? (tone === 'filled' ? c.onAccent : c.ink);
  return (
    <Tap
      onPress={onPress}
      disabled={disabled}
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      hitSlop={4}
      scale={0.92}
      style={[{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, overflow: 'hidden' }, style]}
    >
      <Icon size={Math.round(size / 2)} color={fg} strokeWidth={1.9} />
    </Tap>
  );
}
