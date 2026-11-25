import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Image as ImageIcon, X, Zap, ZapOff } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { repos } from '@/database/client';
import { useT } from '@/i18n';
import { isAIConfigured } from '@/services/ai/client';
import { isValidBarcode, lookupBarcode, normalizeBarcode } from '@/services/external-food';
import { toastError } from '@/stores/toast';
import { useTheme } from '@/theme';
import { MEAL_TYPES, type MealType } from '@/types/domain';
import { todayKey } from '@/utils/date';
import { AppError, toAppError } from '@/utils/errors';
import { Button, IconButton, Sheet, Tap, Txt } from '@/components/ui';
import { mealForNow } from '@/components/meals/MealParts';
import { useScanStore, type ScanMode } from '@/features/scanner/store';

const MODES: ScanMode[] = ['dish', 'single', 'package', 'label', 'barcode'];
const AI_MODES: ScanMode[] = ['dish', 'single', 'package'];

/** Framing guide in screen coordinates for each mode (null = full frame). */
function guideFor(mode: ScanMode, w: number, h: number) {
  if (mode === 'label') {
    const gw = w * 0.8;
    const gh = Math.min(h * 0.52, gw * 1.35);
    return { x: (w - gw) / 2, y: h * 0.17, width: gw, height: gh };
  }
  if (mode === 'barcode') {
    const gw = w * 0.78;
    return { x: (w - gw) / 2, y: h * 0.32, width: gw, height: gw * 0.45 };
  }
  if (mode === 'package') {
    const gw = w * 0.82;
    return { x: (w - gw) / 2, y: h * 0.15, width: gw, height: h * 0.55 };
  }
  return null;
}

/**
 * Maps the on-screen guide to a normalised crop of the photo. The preview is drawn
 * "cover", so the visible part of the photo depends on both aspect ratios.
 */
function cropFromGuide(guide: { x: number; y: number; width: number; height: number }, screen: { w: number; h: number }, photo: { w: number; h: number }) {
  const scale = Math.max(screen.w / photo.w, screen.h / photo.h);
  const offX = (photo.w * scale - screen.w) / 2;
  const offY = (photo.h * scale - screen.h) / 2;
  const margin = 0.06;
  const x = (guide.x + offX) / (photo.w * scale) - margin;
  const y = (guide.y + offY) / (photo.h * scale) - margin;
  const width = guide.width / (photo.w * scale) + margin * 2;
  const height = guide.height / (photo.h * scale) + margin * 2;
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  return { x: clamp(x), y: clamp(y), width: Math.min(1 - clamp(x), width), height: Math.min(1 - clamp(y), height) };
}

export default function ScannerScreen() {
  const { c, radius } = useTheme();
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const params = useLocalSearchParams<{ mode?: ScanMode; date?: string; meal?: MealType; barcode?: string; name?: string; brand?: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const [mode, setMode] = useState<ScanMode>(params.mode && MODES.includes(params.mode) ? params.mode : 'dish');
  const [torch, setTorch] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(true);
  const [aiReady, setAiReady] = useState<boolean | null>(null);
  const [lookup, setLookup] = useState<{ code: string; state: 'loading' | 'not_found' | 'offline' } | null>(null);
  const cameraRef = useRef<CameraView>(null);
  const lastCode = useRef<{ code: string; at: number } | null>(null);
  const startSession = useScanStore((s) => s.start);

  const date = params.date ?? todayKey();
  const meal: MealType = params.meal && MEAL_TYPES.includes(params.meal) ? params.meal : mealForNow();

  useEffect(() => {
    void isAIConfigured().then(setAiReady);
  }, []);

  // Pause the camera when another screen covers it (saves battery, frees the sensor).
  useFocusEffect(
    useCallback(() => {
      setActive(true);
      lastCode.current = null;
      return () => setActive(false);
    }, []),
  );

  const guide = guideFor(mode, width, height);
  const needsAi = AI_MODES.includes(mode) && aiReady === false;

  const goReview = (photoUri: string, crop: { x: number; y: number; width: number; height: number } | null) => {
    startSession({
      mode: mode === 'barcode' ? 'label' : mode,
      photoUri,
      crop,
      date,
      meal,
      barcode: params.barcode ?? null,
      carry: params.name || params.brand ? { name: params.name, brand: params.brand } : null,
    });
    router.push('/scan/review');
  };

  const capture = async () => {
    if (!cameraRef.current || busy || !ready) return;
    setBusy(true);
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.9, exif: false, skipProcessing: false });
      if (!photo?.uri) throw new AppError('camera_unavailable');
      const crop = guide && mode === 'label' ? cropFromGuide(guide, { w: width, h: height }, { w: photo.width, h: photo.height }) : null;
      goReview(photo.uri, crop);
    } catch (e) {
      toastError(toAppError(e, 'camera_unavailable'));
    } finally {
      setBusy(false);
    }
  };

  const pickFromGallery = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9, allowsEditing: mode === 'label' });
      if (res.canceled || !res.assets[0]) return;
      goReview(res.assets[0].uri, null);
    } catch (e) {
      toastError(e);
    }
  };

  const onBarcode = async (result: BarcodeScanningResult) => {
    if (mode !== 'barcode' || lookup?.state === 'loading') return;
    const code = normalizeBarcode(result.data);
    if (!isValidBarcode(code)) return;
    const now = Date.now();
    if (lastCode.current && lastCode.current.code === code && now - lastCode.current.at < 4000) return;
    lastCode.current = { code, at: now };
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setLookup({ code, state: 'loading' });
    try {
      const res = await lookupBarcode(repos, code, lang);
      if (res.status === 'found') {
        setLookup(null);
        router.push({ pathname: '/food/[id]', params: { id: res.food.id, date, meal } });
      } else {
        setLookup({ code, state: res.offline ? 'offline' : 'not_found' });
      }
    } catch (e) {
      setLookup(null);
      toastError(e);
    }
  };

  // ---------------------------------------------------------------- permission states
  if (!permission) return <View style={[styles.fill, { backgroundColor: '#000' }]} />;
  if (!permission.granted) {
    return (
      <View style={[styles.fill, styles.center, { backgroundColor: c.ground, paddingTop: insets.top, paddingHorizontal: 32 }]}>
        <View style={[styles.closeAbs, { top: insets.top + 8 }]}>
          <IconButton icon={X} label={t('a11y.closeScanner')} onPress={() => router.back()} />
        </View>
        <Txt variant="headline" align="center">
          {t('scanner.permissionTitle')}
        </Txt>
        <Txt variant="body" tone="ink2" align="center" style={styles.permBody}>
          {t('scanner.permissionBody')}
        </Txt>
        {permission.canAskAgain ? (
          <Button label={t('scanner.permissionGrant')} onPress={() => void requestPermission()} size="lg" />
        ) : (
          <Button label={t('scanner.permissionSettings')} onPress={() => void Linking.openSettings()} size="lg" />
        )}
        <Button label={t('scanner.gallery')} variant="text" icon={ImageIcon} onPress={pickFromGallery} style={styles.mt} />
      </View>
    );
  }

  const scrim = 'rgba(10,8,12,0.55)';
  return (
    <View style={[styles.fill, { backgroundColor: '#000' }]}>
      {active ? (
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torch}
          animateShutter={false}
          onCameraReady={() => setReady(true)}
          onMountError={() => toastError(new AppError('camera_unavailable'))}
          barcodeScannerSettings={mode === 'barcode' ? { barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] } : undefined}
          onBarcodeScanned={mode === 'barcode' ? onBarcode : undefined}
        />
      ) : null}

      {/* Dim everything outside the guide so the frame reads as the target. */}
      {guide ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <View style={{ height: guide.y, backgroundColor: scrim }} />
          <View style={{ flexDirection: 'row', height: guide.height }}>
            <View style={{ width: guide.x, backgroundColor: scrim }} />
            <View style={{ width: guide.width, borderRadius: radius.lg, borderWidth: 2, borderColor: mode === 'barcode' && lookup ? c.semola : 'rgba(244,239,231,0.9)' }} />
            <View style={{ flex: 1, backgroundColor: scrim }} />
          </View>
          <View style={{ flex: 1, backgroundColor: scrim }} />
        </View>
      ) : null}

      <View style={[styles.top, { paddingTop: insets.top + 4 }]}>
        <IconButton icon={X} label={t('a11y.closeScanner')} onPress={() => router.back()} color="#F4EFE7" style={{ backgroundColor: scrim }} />
        <View style={styles.flex} />
        <IconButton icon={torch ? Zap : ZapOff} label={t('a11y.toggleFlash')} onPress={() => setTorch((v) => !v)} color={torch ? c.semola : '#F4EFE7'} style={{ backgroundColor: scrim }} selected={torch} />
        <IconButton icon={ImageIcon} label={t('a11y.pickFromGallery')} onPress={pickFromGallery} color="#F4EFE7" style={[styles.ml, { backgroundColor: scrim }]} />
      </View>

      <View style={[styles.hint, { top: guide ? guide.y + guide.height + 14 : height * 0.62 }]} pointerEvents="none">
        <Txt variant="bodyStrong" color="#F4EFE7" align="center" style={styles.shadowText}>
          {lookup?.state === 'loading' ? t('scanner.lookingUp') : t(`scanner.hints.${mode}`)}
        </Txt>
        {lookup?.state === 'loading' ? <ActivityIndicator color={c.semola} style={styles.mt8} /> : null}
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 16, backgroundColor: scrim }]}>
        {needsAi ? (
          <Animated.View entering={FadeIn} exiting={FadeOut} style={[styles.aiNotice, { backgroundColor: c.surface1, borderRadius: radius.lg }]}>
            <Txt variant="bodyStrong">{t('scanner.aiNeededTitle')}</Txt>
            <Txt variant="bodySmall" tone="ink2">
              {t('scanner.aiNeededBody')}
            </Txt>
            <View style={styles.aiActions}>
              <Button label={t('scanner.useLabelMode')} variant="text" onPress={() => setMode('label')} />
              <Button label={t('scanner.configureAi')} variant="tonal" onPress={() => router.push('/settings/ai')} />
            </View>
          </Animated.View>
        ) : null}

        <ModeBar
          mode={mode}
          onChange={(m) => {
            setMode(m);
            setLookup(null);
          }}
        />

        <View style={styles.shutterRow}>
          {mode === 'barcode' ? (
            <View style={styles.shutterPlaceholder} />
          ) : (
            <Tap
              onPress={capture}
              disabled={busy || !ready || needsAi}
              scale={0.92}
              ripple={false}
              accessibilityLabel={t('a11y.takePhoto')}
              style={[styles.shutter, { borderColor: c.semola }]}
            >
              <View style={[styles.shutterInner, { backgroundColor: busy ? c.surface3 : '#F4EFE7' }]}>{busy ? <ActivityIndicator color={c.semola} /> : null}</View>
            </Tap>
          )}
        </View>
      </View>

      <Sheet
        visible={lookup?.state === 'not_found' || lookup?.state === 'offline'}
        onClose={() => setLookup(null)}
        title={t('scanner.notFoundTitle')}
        subtitle={lookup ? (lookup.state === 'offline' ? t('scanner.notFoundOffline', { code: lookup.code }) : t('scanner.notFoundBody', { code: lookup.code })) : undefined}
      >
        <View style={styles.sheetActions}>
          <Button
            label={t('scanner.photographLabel')}
            size="lg"
            onPress={() => {
              const code = lookup?.code;
              setLookup(null);
              setMode('label');
              router.setParams({ barcode: code });
            }}
          />
          <Button
            label={t('scanner.enterManually')}
            variant="tonal"
            size="lg"
            onPress={() => {
              const code = lookup?.code;
              setLookup(null);
              router.push({ pathname: '/food/edit', params: { barcode: code, date, meal, log: '1' } });
            }}
          />
        </View>
      </Sheet>
    </View>
  );
}

/**
 * Horizontal mode selector. On phones narrower than the five labels it scrolls, and it
 * keeps the selected mode centred so it never sits half-clipped at the edge.
 */
function ModeBar({ mode, onChange }: { mode: ScanMode; onChange: (m: ScanMode) => void }) {
  const { c, radius } = useTheme();
  const { t } = useT();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const layouts = useRef<Partial<Record<ScanMode, { x: number; width: number }>>>({});
  const viewport = useRef(0);

  const center = (m: ScanMode, animated: boolean) => {
    const l = layouts.current[m];
    if (!l || !viewport.current) return;
    scrollRef.current?.scrollTo({ x: Math.max(0, l.x + l.width / 2 - viewport.current / 2), animated });
  };

  useEffect(() => {
    center(mode, true);
  }, [mode]);

  return (
    <ScrollView
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.modes}
      accessibilityRole="tablist"
      onLayout={(e: LayoutChangeEvent) => {
        viewport.current = e.nativeEvent.layout.width;
        center(mode, false);
      }}
    >
      {MODES.map((m) => {
        const selected = m === mode;
        return (
          <View
            key={m}
            onLayout={(e: LayoutChangeEvent) => {
              layouts.current[m] = { x: e.nativeEvent.layout.x, width: e.nativeEvent.layout.width };
              if (selected) center(m, false);
            }}
          >
            <Tap
              onPress={() => onChange(m)}
              haptic="selection"
              ripple={false}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={[styles.mode, { backgroundColor: selected ? 'rgba(244,239,231,0.16)' : 'transparent', borderRadius: radius.pill }]}
            >
              <Txt variant="label" color={selected ? c.semola : '#F4EFE7'}>
                {t(`scanner.modes.${m}`)}
              </Txt>
            </Tap>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', gap: 12 },
  closeAbs: { position: 'absolute', left: 8 },
  permBody: { marginBottom: 12 },
  mt: { marginTop: 8 },
  mt8: { marginTop: 8 },
  ml: { marginLeft: 8 },
  top: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  hint: { position: 'absolute', left: 24, right: 24, alignItems: 'center' },
  shadowText: { textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 12, gap: 8 },
  aiNotice: { marginHorizontal: 16, padding: 14, gap: 4 },
  aiActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 4 },
  modes: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 8, gap: 2 },
  mode: { minHeight: 48, paddingHorizontal: 10, justifyContent: 'center' },
  shutterRow: { alignItems: 'center', paddingTop: 6 },
  shutterPlaceholder: { height: 80 },
  shutter: { width: 80, height: 80, borderRadius: 40, borderWidth: 4, alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center' },
  sheetActions: { paddingHorizontal: 20, gap: 12, paddingBottom: 8 },
});
