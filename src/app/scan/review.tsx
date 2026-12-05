import { router } from 'expo-router';
import { Check, RotateCcw } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import type { LabelReadResult } from '@/services/ocr/label-reader';
import { useTheme } from '@/theme';
import { AppError, toAppError } from '@/utils/errors';
import { Button, EmptyState, Notice, Screen, Skeleton, TopBar, Txt } from '@/components/ui';
import { LabelReview } from '@/features/scanner/LabelReview';
import { runLabelScan, type PipelineStep } from '@/features/scanner/pipeline';
import { useScanStore } from '@/features/scanner/store';

const STEPS: PipelineStep[] = ['preparing', 'reading', 'parsing'];

function Analyzing({ step }: { step: PipelineStep }) {
  const { c, radius } = useTheme();
  const { t } = useT();
  const current = Math.max(0, STEPS.indexOf(step));
  return (
    <View style={styles.analyzing} accessibilityLiveRegion="polite">
      <Skeleton height={220} radius={radius.lg} />
      <View style={styles.steps}>
        {STEPS.map((s, i) => (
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

/** Confirmation screen after a label photo: nothing is saved until "Aggiungi al diario". */
export default function ReviewScreen() {
  const { t } = useT();
  const session = useScanStore((s) => s.session);
  const [step, setStep] = useState<PipelineStep>('preparing');
  const [result, setResult] = useState<LabelReadResult | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    const run = async () => {
      try {
        const data = await runLabelScan(session, setStep, controller.signal);
        if (!controller.signal.aborted) setResult(data);
      } catch (e) {
        if (!controller.signal.aborted) setError(toAppError(e, 'unknown'));
      }
    };
    void run();
    return () => controller.abort();
  }, [session, attempt]);

  if (!session) {
    return (
      <Screen header={<TopBar title={t('review.title')} />}>
        <EmptyState title={t('errors.unknown')} action={{ label: t('common.back'), onPress: () => router.back() }} />
      </Screen>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="height">
      <Screen header={<TopBar title={t('review.title')} subtitle={t('scanner.labelSubtitle')} />} contentContainerStyle={styles.content}>
        {error ? (
          <View style={styles.errorBox}>
            <Notice tone="error" text={t(`errors.${error.code}`)} detail={error.detail} />
            <View style={styles.errorActions}>
              {error.retryable ? (
                <Button
                  label={t('common.retry')}
                  onPress={() => {
                    setError(null);
                    setResult(null);
                    setStep('preparing');
                    setAttempt((a) => a + 1);
                  }}
                />
              ) : null}
              <Button label={t('review.retake')} variant="tonal" icon={RotateCcw} onPress={() => router.back()} />
              <Button
                label={t('scanner.enterManually')}
                variant="text"
                onPress={() => router.replace({ pathname: '/food/edit', params: { date: session.date, meal: session.meal, log: '1', barcode: session.barcode ?? undefined } })}
              />
            </View>
          </View>
        ) : !result ? (
          <Analyzing step={step} />
        ) : (
          <LabelReview session={session} result={result} />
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
