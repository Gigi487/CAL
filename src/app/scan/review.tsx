import { router } from 'expo-router';
import { Check, RotateCcw } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import type { FoodRecognition } from '@/services/ai/schemas';
import type { LabelReadResult } from '@/services/ocr/label-reader';
import { useAppStore } from '@/stores/app';
import { useTheme } from '@/theme';
import { AppError, toAppError } from '@/utils/errors';
import { Button, EmptyState, Notice, Screen, Skeleton, TopBar, Txt } from '@/components/ui';
import { FoodReview } from '@/features/scanner/FoodReview';
import { LabelReview } from '@/features/scanner/LabelReview';
import { PackageReview } from '@/features/scanner/PackageReview';
import { runFoodScan, runLabelScan, runPackageScan, type PackageScanResult, type PipelineStep, type ReviewItem } from '@/features/scanner/pipeline';
import { useScanStore } from '@/features/scanner/store';

type Result =
  | { kind: 'label'; data: LabelReadResult }
  | { kind: 'food'; recognition: FoodRecognition; items: ReviewItem[] }
  | { kind: 'package'; data: PackageScanResult };

const STEPS: Record<'label' | 'dish' | 'single' | 'package', PipelineStep[]> = {
  label: ['preparing', 'reading', 'parsing'],
  dish: ['preparing', 'recognizing', 'matching'],
  single: ['preparing', 'recognizing', 'matching'],
  package: ['preparing', 'package', 'reading'],
};

function Analyzing({ mode, step }: { mode: keyof typeof STEPS; step: PipelineStep }) {
  const { c, radius } = useTheme();
  const { t } = useT();
  const steps = STEPS[mode];
  const current = Math.max(0, steps.indexOf(step));
  return (
    <View style={styles.analyzing} accessibilityLiveRegion="polite">
      <Skeleton height={220} radius={radius.lg} />
      <View style={styles.steps}>
        {steps.map((s, i) => (
          <View key={s} style={styles.step}>
            <View style={[styles.stepDot, { backgroundColor: i < current ? c.olio : i === current ? c.semola : c.surface2 }]}>
              {i < current ? <Check size={12} color={c.onAccent} strokeWidth={3} /> : null}
            </View>
            <Txt variant={i === current ? 'bodyStrong' : 'body'} tone={i <= current ? 'ink' : 'ink3'}>
              {t(`review.steps.${s}`)}
            </Txt>
          </View>
        ))}
      </View>
      <Skeleton height={52} />
      <Skeleton height={44} />
      <Skeleton height={44} width="80%" />
      <Skeleton height={44} width="90%" />
    </View>
  );
}

/** Confirmation screen after a capture: nothing is saved until "Aggiungi al diario". */
export default function ReviewScreen() {
  const { t, lang } = useT();
  const session = useScanStore((s) => s.session);
  const ocrProvider = useAppStore((s) => s.settings?.ocrProvider ?? null);
  const [step, setStep] = useState<PipelineStep>('preparing');
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    const run = async () => {
      try {
        if (session.mode === 'label') {
          const data = await runLabelScan(session, ocrProvider, setStep, controller.signal);
          if (!controller.signal.aborted) setResult({ kind: 'label', data });
        } else if (session.mode === 'package') {
          const data = await runPackageScan(session, lang, ocrProvider, setStep, controller.signal);
          if (!data.analysis && !data.label && data.barcodeLookup?.status !== 'found' && data.analysisError) throw data.analysisError;
          if (!controller.signal.aborted) setResult({ kind: 'package', data });
        } else {
          const data = await runFoodScan(session, lang, setStep, controller.signal);
          if (!controller.signal.aborted) setResult({ kind: 'food', recognition: data.recognition, items: data.items });
        }
      } catch (e) {
        if (!controller.signal.aborted) setError(toAppError(e, 'unknown'));
      }
    };
    void run();
    return () => controller.abort();
  }, [session, attempt, lang, ocrProvider]);

  if (!session) {
    return (
      <Screen header={<TopBar title={t('review.title')} />}>
        <EmptyState title={t('errors.unknown')} action={{ label: t('common.back'), onPress: () => router.back() }} />
      </Screen>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="height">
      <Screen header={<TopBar title={t('review.title')} subtitle={t(`scanner.modes.${session.mode}`)} />} contentContainerStyle={styles.content}>
        {error ? (
          <View style={styles.errorBox}>
            <Notice tone={error.code === 'offline' ? 'offline' : 'error'} text={t(`errors.${error.code}`)} detail={error.detail} />
            <View style={styles.errorActions}>
              {error.retryable || error.code === 'invalid_response' ? <Button
                  label={t('common.retry')}
                  onPress={() => {
                    setError(null);
                    setResult(null);
                    setStep('preparing');
                    setAttempt((a) => a + 1);
                  }}
                /> : null}
              <Button label={t('review.retake')} variant="tonal" icon={RotateCcw} onPress={() => router.back()} />
              {error.code === 'provider_not_configured' || error.code === 'provider_auth' ? (
                <Button label={t('scanner.configureAi')} variant="text" onPress={() => router.push('/settings/ai')} />
              ) : null}
              {session.mode === 'label' || error.code === 'label_not_found' ? (
                <Button label={t('scanner.enterManually')} variant="text" onPress={() => router.replace({ pathname: '/food/edit', params: { date: session.date, meal: session.meal, log: '1', barcode: session.barcode ?? undefined } })} />
              ) : null}
            </View>
          </View>
        ) : !result ? (
          <Analyzing mode={session.mode} step={step} />
        ) : result.kind === 'label' ? (
          <LabelReview session={session} result={result.data} />
        ) : result.kind === 'package' ? (
          <PackageReview session={session} result={result.data} />
        ) : (
          <FoodReview session={session} recognition={result.recognition} initialItems={result.items} />
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingBottom: 32 },
  analyzing: { paddingHorizontal: 20, gap: 14 },
  steps: { gap: 10, paddingVertical: 4 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 28 },
  stepDot: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  errorBox: { paddingHorizontal: 20, gap: 16 },
  errorActions: { gap: 8, alignItems: 'flex-start' },
});
