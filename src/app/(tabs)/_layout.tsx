import { Redirect, router, Tabs } from 'expo-router';
import { ChartColumn, House, NotebookText, ScanLine, User, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useT } from '@/i18n';
import { useAppStore } from '@/stores/app';
import { useTheme } from '@/theme';
import { NAV_HEIGHT } from '@/theme/tokens';
import { Tap, Txt } from '@/components/ui';

const ICONS: Record<string, LucideIcon> = {
  index: House,
  diary: NotebookText,
  scanner: ScanLine,
  progress: ChartColumn,
  profile: User,
};

function NavItem({ name, label, focused, onPress }: { name: string; label: string; focused: boolean; onPress: () => void }) {
  const { c, radius, motion, reduceMotion } = useTheme();
  const Icon = ICONS[name] ?? House;
  const isScanner = name === 'scanner';
  const indicator = useAnimatedStyle(() => ({
    opacity: withTiming(focused ? 1 : 0, { duration: reduceMotion ? 0 : motion.base }),
    transform: [{ scaleX: withTiming(focused ? 1 : 0.6, { duration: reduceMotion ? 0 : motion.base }) }],
  }));
  return (
    <Tap
      onPress={onPress}
      haptic={isScanner ? 'medium' : 'selection'}
      ripple={false}
      scale={0.94}
      style={styles.item}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
    >
      {isScanner ? (
        <View style={[styles.scanner, { backgroundColor: c.semola, borderRadius: radius.pill }]}>
          <Icon size={26} color={c.onAccent} strokeWidth={2.1} />
        </View>
      ) : (
        <View style={styles.pillWrap}>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.navIndicator, borderRadius: radius.pill }, indicator]} />
          <Icon size={24} color={focused ? c.ink : c.ink2} strokeWidth={focused ? 2.1 : 1.8} />
        </View>
      )}
      <Txt variant="caption" color={focused || isScanner ? c.ink : c.ink2} numberOfLines={1}>
        {label}
      </Txt>
    </Tap>
  );
}

/**
 * Material navigation bar (5 destinations). The Scanner destination is drawn as a
 * filled semola pill and opens the full-screen camera instead of a tab, so it is
 * one tap from every main screen.
 */
function NavBar({ state, navigateToTab }: BottomTabBarProps) {
  const { c } = useTheme();
  const { t } = useT();
  const insets = useSafeAreaInsets();
  const labels: Record<string, string> = {
    index: t('tabs.home'),
    diary: t('tabs.diary'),
    scanner: t('tabs.scanner'),
    progress: t('tabs.progress'),
    profile: t('tabs.profile'),
  };
  return (
    <View style={[styles.bar, { backgroundColor: c.navBar, paddingBottom: insets.bottom, height: NAV_HEIGHT + insets.bottom, borderTopColor: c.lineSoft }]} accessibilityRole="tablist">
      {state.routes.map((route, index) => (
        <NavItem
          key={route.key}
          name={route.name}
          label={labels[route.name] ?? route.name}
          focused={state.index === index && route.name !== 'scanner'}
          onPress={() => {
            if (route.name === 'scanner') {
              router.push('/scan');
              return;
            }
            if (state.index !== index) navigateToTab(route.key);
          }}
        />
      ))}
    </View>
  );
}

export default function TabsLayout() {
  const { c } = useTheme();
  const onboarded = useAppStore((s) => s.settings?.onboarded ?? true);
  if (!onboarded) return <Redirect href="/welcome" />;
  return (
    <Tabs tabBar={(props) => <NavBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.ground }, animation: 'fade' }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="diary" />
      <Tabs.Screen name="scanner" />
      <Tabs.Screen name="progress" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, paddingTop: 10, paddingBottom: 12 },
  pillWrap: { width: 64, height: 32, alignItems: 'center', justifyContent: 'center' },
  // Taller pill, same 32 dp layout slot as its siblings so every label shares one baseline.
  scanner: { width: 64, height: 44, alignItems: 'center', justifyContent: 'center', marginTop: -9, marginBottom: -3 },
});
