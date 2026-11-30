import {
  Archivo_400Regular,
  Archivo_500Medium,
  Archivo_600SemiBold,
  Archivo_700Bold,
  Archivo_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/archivo';
import { router, Stack, useSegments } from 'expo-router';
import { unboundRouter } from 'expo-router/build/global-state/router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { Component, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { db, repos } from '@/database/client';
import migrations from '@/database/migrations/migrations';
import { seedGenericFoods } from '@/database/seed';
import { setAISettingsResolver } from '@/services/ai/client';
import { configureNotifications } from '@/services/notifications';
import { startReminderSync } from '@/services/reminders';
import { useAppStore } from '@/stores/app';
import { ThemeProvider, useTheme } from '@/theme';
import { NAV_HEIGHT } from '@/theme/tokens';
import { t } from '@/i18n';
import { Button, SnackbarHost, Txt } from '@/components/ui';
import { PastDayConfirmHost } from '@/components/meals/PastDayConfirm';
import { logError } from '@/utils/errors';
import { guardImperativeRouter } from '@/utils/router-guard';

void SplashScreen.preventAutoHideAsync();
// Keep router.push() working after Android recreates the activity (font size, display size, language).
guardImperativeRouter(router as unknown as Record<string, unknown>, unboundRouter as unknown as Record<string, unknown>);

function Navigator() {
  const { c, isDark } = useTheme();
  const segments = useSegments();
  const inTabs = segments[0] === '(tabs)';
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(c.ground);
  }, [c.ground]);
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: c.ground },
          animation: 'slide_from_right',
          animationDuration: 220,
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="scan/index" options={{ presentation: 'fullScreenModal', animation: 'fade_from_bottom' }} />
        <Stack.Screen name="welcome" options={{ animation: 'fade', gestureEnabled: false }} />
      </Stack>
      <SnackbarHost bottomOffset={inTabs ? NAV_HEIGHT : 0} />
      <PastDayConfirmHost />
    </>
  );
}

class ErrorBoundary extends Component<{ children: ReactNode; fallback: (reset: () => void) => ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    logError('render', error);
  }
  render() {
    return this.state.error ? this.props.fallback(() => this.setState({ error: null })) : this.props.children;
  }
}

function CrashScreen({ onReset }: { onReset: () => void }) {
  const { c } = useTheme();
  return (
    <View style={[styles.center, { backgroundColor: c.ground }]}>
      <Txt variant="titleLarge" align="center">
        {t('errors.unknown')}
      </Txt>
      <Button label={t('common.retry')} onPress={onReset} style={styles.mt} />
    </View>
  );
}

/** Applies migrations, seeds the reference foods, loads settings. */
function Bootstrap({ children }: { children: ReactNode }) {
  const { success, error } = useMigrations(db, migrations);
  const settings = useAppStore((s) => s.settings);
  const [ready, setReady] = useState(false);
  const [initError, setInitError] = useState<unknown>(null);

  useEffect(() => {
    if (!success || ready) return;
    try {
      repos.profile.ensureUser();
      seedGenericFoods(repos);
      repos.cache.purgeExpired();
      useAppStore.getState().loadSettings();
      setAISettingsResolver(() => {
        const s = useAppStore.getState().settings;
        return { aiProvider: s?.aiProvider ?? null, aiModel: s?.aiModel ?? null };
      });
      void configureNotifications();
      startReminderSync();
      // One-time synchronisation with an external system (the database) after migrations.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setReady(true);
    } catch (e) {
      logError('bootstrap', e);
      setInitError(e);
    }
  }, [success, ready]);

  if (error || initError) {
    return (
      <ThemeProvider preference="dark">
        <BootError />
      </ThemeProvider>
    );
  }
  if (!ready || !settings) return null;
  return <ThemeProvider preference={settings.theme}>{children}</ThemeProvider>;
}

function BootError() {
  const { c } = useTheme();
  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);
  return (
    <View style={[styles.center, { backgroundColor: c.ground }]}>
      <Txt variant="titleLarge" align="center">
        {t('errors.database')}
      </Txt>
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Archivo_400Regular,
    Archivo_500Medium,
    Archivo_600SemiBold,
    Archivo_700Bold,
    Archivo_800ExtraBold,
  });
  const settings = useAppStore((s) => s.settings);
  const ready = (fontsLoaded || fontError) && settings;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  return (
    <GestureHandlerRootView style={styles.flex}>
      <SafeAreaProvider>
        <Bootstrap>
          {fontsLoaded || fontError ? (
            <ErrorBoundary fallback={(reset) => <CrashScreen onReset={reset} />}>
              <Navigator />
            </ErrorBoundary>
          ) : null}
        </Bootstrap>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#141017' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  mt: { marginTop: 16 },
});
