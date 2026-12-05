import { CameraView, scanFromURLAsync, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Image as ImageIcon, X, Zap, ZapOff } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { repos } from '@/database/client';
import { useT } from '@/i18n';
import { isValidBarcode, lookupBarcode, normalizeBarcode } from '@/services/external-food';
import { toastError } from '@/stores/toast';
import { useTheme } from '@/theme';
import { MEAL_TYPES, type MealType } from '@/types/domain';
import { todayKey } from '@/utils/date';
import { AppError, logError, toAppError } from '@/utils/errors';
import { Button, IconButton, Sheet, Tap, Txt } from '@/components/ui';
import { mealForNow } from '@/components/meals/MealParts';
import { useScanStore } from '@/features/scanner/store';

const BARCODE_TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e'] as const;

/** Framing guide in screen coordinates: the nutrition table goes inside, a barcode can be anywhere. */
function guideFor(w: number, h: number) {
  const gw = w * 0.8;
  const gh = Math.min(h * 0.5, gw * 1.3);
  return { x: (w - gw) / 2, y: h * 0.16, width: gw, height: gh };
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

/**
 * One camera, no modes: a barcode in view is read on its own (local database, then
 * Open Food Facts); the shutter photographs the nutrition table, read on the phone.
 */
export default function ScannerScreen() {
  const { c, radius } = useTheme();
  const { t, lang } = useT();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const params = useLocalSearchParams<{ date?: string; meal?: MealType; barcode?: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(true);
  const [lookup, setLookup] = useState<{ code: string; state: 'loading' | 'not_found' | 'offline' } | null>(null);
  const cameraRef = useRef<CameraView>(null);
  const lastCode = useRef<{ code: string; at: number } | null>(null);
  const startSession = useScanStore((s) => s.start);

  const date = params.date ?? todayKey();
  const meal: MealType = params.meal && MEAL_TYPES.includes(params.meal) ? params.meal : mealForNow();
  // A product the next label photo will be linked to ("barcode not found" → photograph the table).
  const linking = params.barcode && isValidBarcode(params.barcode) ? params.barcode : null;

  // Pause the camera when another screen covers it (saves battery, frees the sensor).
  useFocusEffect(
    useCallback(() => {
      setActive(true);
      lastCode.current = null;
      return () => setActive(false);
    }, []),
  );

  const guide = guideFor(width, height);

  const goReview = (photoUri: string, crop: { x: number; y: number; width: number; height: number } | null) => {
    startSession({ photoUri, crop, date, meal, barcode: linking });
    router.push('/scan/review');
  };

  const findProduct = async (code: string) => {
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

  const capture = async () => {
    if (!cameraRef.current || busy || !ready) return;
    setBusy(true);
    try {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.9, exif: false, skipProcessing: false });
      if (!photo?.uri) throw new AppError('camera_unavailable');
      goReview(photo.uri, cropFromGuide(guide, { w: width, h: height }, { w: photo.width, h: photo.height }));
    } catch (e) {
      toastError(toAppError(e, 'camera_unavailable'));
    } finally {
      setBusy(false);
    }
  };

  /** A picture from the gallery: its barcode if it shows one, otherwise its nutrition table. */
  const pickFromGallery = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9, allowsEditing: true });
      const uri = res.canceled ? null : res.assets[0]?.uri;
      if (!uri) return;
      if (!linking) {
        const found = await scanFromURLAsync(uri, [...BARCODE_TYPES]).catch((e: unknown) => {
          logError('gallery:barcode', e);
          return [];
        });
        const code = found.map((b) => normalizeBarcode(b.data)).find(isValidBarcode);
        if (code) {
          await findProduct(code);
          return;
        }
      }
      goReview(uri, null);
    } catch (e) {
      toastError(e);
    }
  };

  const onBarcode = (result: BarcodeScanningResult) => {
    if (lookup || busy) return;
    const code = normalizeBarcode(result.data);
    if (!isValidBarcode(code) || code === linking) return;
    const now = Date.now();
    if (lastCode.current && lastCode.current.code === code && now - lastCode.current.at < 4000) return;
    lastCode.current = { code, at: now };
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    void findProduct(code);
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
  const loading = lookup?.state === 'loading';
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
          barcodeScannerSettings={{ barcodeTypes: [...BARCODE_TYPES] }}
          onBarcodeScanned={lookup ? undefined : onBarcode}
        />
      ) : null}

      {/* Dim everything outside the guide so the frame reads as the target. */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={{ height: guide.y, backgroundColor: scrim }} />
        <View style={{ flexDirection: 'row', height: guide.height }}>
          <View style={{ width: guide.x, backgroundColor: scrim }} />
          <View style={{ width: guide.width, borderRadius: radius.lg, borderWidth: 2, borderColor: loading ? c.semola : 'rgba(244,239,231,0.9)' }} />
          <View style={{ flex: 1, backgroundColor: scrim }} />
        </View>
        <View style={{ flex: 1, backgroundColor: scrim }} />
      </View>

      <View style={[styles.top, { paddingTop: insets.top + 4 }]}>
        <IconButton icon={X} label={t('a11y.closeScanner')} onPress={() => router.back()} color="#F4EFE7" style={{ backgroundColor: scrim }} />
        <View style={styles.flex} />
        <IconButton icon={torch ? Zap : ZapOff} label={t('a11y.toggleFlash')} onPress={() => setTorch((v) => !v)} color={torch ? c.semola : '#F4EFE7'} style={{ backgroundColor: scrim }} selected={torch} />
        <IconButton icon={ImageIcon} label={t('a11y.pickFromGallery')} onPress={pickFromGallery} color="#F4EFE7" style={[styles.ml, { backgroundColor: scrim }]} />
      </View>

      <View style={[styles.hint, { top: guide.y + guide.height + 14 }]} pointerEvents="none" accessibilityLiveRegion="polite">
        {loading ? (
          <>
            <Txt variant="bodyStrong" color="#F4EFE7" align="center" style={styles.shadowText}>
              {t('scanner.lookingUp')}
            </Txt>
            <ActivityIndicator color={c.semola} style={styles.mt8} />
          </>
        ) : (
          <>
            <Txt variant="bodyStrong" color="#F4EFE7" align="center" style={styles.shadowText}>
              {linking ? t('scanner.linkHint') : t('scanner.hint')}
            </Txt>
            <Txt variant="bodySmall" color="rgba(244,239,231,0.82)" align="center" style={[styles.shadowText, styles.mt4]}>
              {linking ? t('scanner.linkHintBody', { code: linking }) : t('scanner.hintBody')}
            </Txt>
          </>
        )}
      </View>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 20, backgroundColor: scrim }]}>
        <Tap
          onPress={capture}
          disabled={busy || !ready}
          scale={0.92}
          ripple={false}
          accessibilityLabel={t('a11y.takePhoto')}
          style={[styles.shutter, { borderColor: c.semola }]}
        >
          <View style={[styles.shutterInner, { backgroundColor: busy ? c.surface3 : '#F4EFE7' }]}>{busy ? <ActivityIndicator color={c.semola} /> : null}</View>
        </Tap>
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

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', gap: 12 },
  closeAbs: { position: 'absolute', left: 8 },
  permBody: { marginBottom: 12 },
  mt: { marginTop: 8 },
  mt4: { marginTop: 4 },
  mt8: { marginTop: 8 },
  ml: { marginLeft: 8 },
  top: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  hint: { position: 'absolute', left: 24, right: 24, alignItems: 'center' },
  shadowText: { textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 6, textShadowOffset: { width: 0, height: 1 } },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingTop: 16, alignItems: 'center' },
  shutter: { width: 80, height: 80, borderRadius: 40, borderWidth: 4, alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center' },
  sheetActions: { paddingHorizontal: 20, gap: 12, paddingBottom: 8 },
});
