import { useEffect, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme';
import { Button } from './Button';
import { Txt } from './Txt';

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  /** Wrap content in a ScrollView (long lists). */
  scroll?: boolean;
}

/**
 * Material modal bottom sheet: drag handle, swipe down to dismiss, scrim tap and
 * system Back close it. Content height drives the sheet, capped at 90%.
 */
export function Sheet({ visible, onClose, title, subtitle, children, scroll }: SheetProps) {
  const { c, radius, motion, reduceMotion } = useTheme();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(visible);
  // Mount as soon as the sheet becomes visible (state derived during render).
  if (visible && !mounted) setMounted(true);
  const y = useSharedValue(height);
  const scrim = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      scrim.set(withTiming(1, { duration: motion.base }));
      y.set(reduceMotion ? 0 : withSpring(0, { damping: 26, stiffness: 260, mass: 0.9 }));
    } else {
      scrim.set(withTiming(0, { duration: motion.fast }));
      y.set(
        withTiming(height, { duration: motion.base, easing: motion.easeOut }, (done) => {
          if (done) runOnJS(setMounted)(false);
        }),
      );
    }
  }, [visible, height, motion, reduceMotion, scrim, y]);

  const pan = Gesture.Pan()
    .activeOffsetY(12)
    .onUpdate((e) => {
      y.set(Math.max(0, e.translationY));
    })
    .onEnd((e) => {
      if (e.translationY > 120 || e.velocityY > 900) runOnJS(onClose)();
      else y.set(withSpring(0, { damping: 26, stiffness: 260 }));
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const scrimStyle = useAnimatedStyle(() => ({ opacity: scrim.value }));

  if (!mounted) return null;
  const Body = scroll ? ScrollView : View;
  return (
    <Modal transparent visible={mounted} onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent animationType="none">
      <GestureHandlerRootView style={styles.flex}>
        <KeyboardAvoidingView style={styles.flex} behavior="height">
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.scrim }, scrimStyle]}>
            <Pressable style={styles.flex} onPress={onClose} accessibilityLabel="close" />
          </Animated.View>
          <View style={styles.end} pointerEvents="box-none">
            <Animated.View
              accessibilityViewIsModal
              style={[
                styles.sheet,
                { backgroundColor: c.surface1, borderTopLeftRadius: radius.xl + 8, borderTopRightRadius: radius.xl + 8, maxHeight: height * 0.9, paddingBottom: insets.bottom + 12 },
                sheetStyle,
              ]}
            >
              <GestureDetector gesture={pan}>
                <View style={styles.handleArea}>
                  <View style={[styles.handle, { backgroundColor: c.line }]} />
                  {title ? (
                    <View style={styles.header}>
                      <Txt variant="titleLarge" accessibilityRole="header">
                        {title}
                      </Txt>
                      {subtitle ? (
                        <Txt variant="bodySmall" tone="ink2">
                          {subtitle}
                        </Txt>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              </GestureDetector>
              <Body keyboardShouldPersistTaps="handled" style={scroll ? styles.scroll : undefined}>
                {children}
              </Body>
            </Animated.View>
          </View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

export interface ConfirmProps {
  visible: boolean;
  title: string;
  body?: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
  confirmDisabled?: boolean;
}

/** Material dialog, reserved for decisions that must interrupt (destructive actions). */
export function ConfirmDialog({ visible, title, body, confirmLabel, cancelLabel, destructive, onConfirm, onCancel, children, confirmDisabled }: ConfirmProps) {
  const { c, radius } = useTheme();
  return (
    <Modal transparent visible={visible} onRequestClose={onCancel} statusBarTranslucent animationType="fade">
      <View style={[styles.dialogWrap, { backgroundColor: c.scrim }]}>
        <View style={[styles.dialog, { backgroundColor: c.surface2, borderRadius: radius.xl + 8 }]} accessibilityViewIsModal>
          <Txt variant="titleLarge" accessibilityRole="header">
            {title}
          </Txt>
          {body ? (
            <Txt variant="body" tone="ink2" style={styles.dialogBody}>
              {body}
            </Txt>
          ) : null}
          {children}
          <View style={styles.dialogActions}>
            <Button label={cancelLabel} variant="text" onPress={onCancel} />
            <Button label={confirmLabel} variant={destructive ? 'danger' : 'filled'} onPress={onConfirm} disabled={confirmDisabled} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  end: { flex: 1, justifyContent: 'flex-end' },
  sheet: { overflow: 'hidden' },
  handleArea: { paddingTop: 10, paddingBottom: 4 },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 8 },
  header: { paddingHorizontal: 20, paddingBottom: 8, paddingTop: 4, gap: 2 },
  scroll: { flexGrow: 0 },
  dialogWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  dialog: { width: '100%', maxWidth: 420, padding: 24, gap: 8 },
  dialogBody: { marginTop: 4 },
  dialogActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 16 },
});
