import { Text, type TextProps, type TextStyle } from 'react-native';
import { useTheme } from '@/theme';
import type { TypeVariant } from '@/theme/tokens';

export interface TxtProps extends TextProps {
  variant?: TypeVariant;
  color?: string;
  tone?: 'ink' | 'ink2' | 'ink3';
  /** Tabular figures so columns of numbers line up. */
  tabular?: boolean;
  align?: TextStyle['textAlign'];
}

export function Txt({ variant = 'body', color, tone = 'ink', tabular, align, style, ...rest }: TxtProps) {
  const { c, type } = useTheme();
  return (
    <Text
      maxFontSizeMultiplier={1.6}
      {...rest}
      style={[
        type[variant],
        { color: color ?? c[tone], textAlign: align },
        tabular ? { fontVariant: ['tabular-nums'] } : null,
        style,
      ]}
    />
  );
}
