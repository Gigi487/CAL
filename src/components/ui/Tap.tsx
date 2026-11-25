import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useTheme } from '@/theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface TapProps extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  /** Scale down slightly while pressed. */
  scale?: number;
  haptic?: 'light' | 'medium' | 'selection' | null;
  ripple?: boolean;
  rippleColor?: string;
}

/**
 * Base pressable: Material ripple on Android plus a short spring press-scale, and an
 * optional haptic tick. Every interactive element in the app goes through it.
 */
export function Tap({ style, children, scale = 0.97, haptic = null, ripple = true, rippleColor, onPressIn, onPressOut, onPress, disabled, ...rest }: TapProps) {
  const { motion, reduceMotion, isDark } = useTheme();
  const pressed = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: pressed.value }] }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      android_ripple={ripple ? { color: rippleColor ?? (isDark ? 'rgba(244,239,231,0.10)' : 'rgba(28,22,32,0.08)'), borderless: false } : undefined}
      disabled={disabled}
      onPressIn={(e) => {
        if (!reduceMotion && scale < 1) pressed.set(withSpring(scale, motion.press));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        pressed.set(withSpring(1, motion.press));
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic === 'light') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        else if (haptic === 'medium') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        else if (haptic === 'selection') void Haptics.selectionAsync();
        onPress?.(e);
      }}
      style={[animated, style, disabled ? { opacity: 0.45 } : null]}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  );
}
