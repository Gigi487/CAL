import { Check } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { PROVIDERS, testProvider } from '@/services/ai/client';
import { AppError, toAppError } from '@/utils/errors';
import { getAiKey, getGoogleVisionKey, getUsdaKey, maskKey, setSecret } from '@/services/secrets';
import { isMlkitOcrAvailable } from 'mlkit-ocr';
import { useAppStore, useSettings } from '@/stores/app';
import { toast, toastError } from '@/stores/toast';
import type { AIProviderId, OcrProviderId } from '@/types/domain';
import { ENV } from '@/constants/env';
import { useTheme } from '@/theme';
import { Button, Chip, ChipRow, Field, ListRow, Notice, Screen, SectionTitle, Segmented, Sheet, TopBar, Txt } from '@/components/ui';

const KEY_HELP: Record<AIProviderId, string> = {
  gemini: 'https://aistudio.google.com/apikey',
  anthropic: 'https://console.anthropic.com/settings/keys',
  openai: 'https://platform.openai.com/api-keys',
};

export default function AiSettingsScreen() {
  const { c } = useTheme();
  const { t } = useT();
  const settings = useSettings();
  const update = useAppStore((s) => s.updateSettings);
  const provider: AIProviderId = settings.aiProvider ?? ENV.aiProvider;
  const [keyInfo, setKeyInfo] = useState<{ key: string | null; origin: 'app' | 'env' | null }>({ key: null, origin: null });
  const [keyInput, setKeyInput] = useState('');
  const [testing, setTesting] = useState(false);
  const [check, setCheck] = useState<{ ok: true; model: string } | { ok: false; error: AppError } | null>(null);
  const [models, setModels] = useState<string[] | null>(null);
  const [modelSheet, setModelSheet] = useState(false);
  const [vision, setVision] = useState<string | null>(null);
  const [usda, setUsda] = useState<string | null>(null);
  const [visionInput, setVisionInput] = useState('');
  const [usdaInput, setUsdaInput] = useState('');

  useEffect(() => {
    void getAiKey(provider).then(setKeyInfo);
  }, [provider]);
  useEffect(() => {
    void getGoogleVisionKey().then(setVision);
    void getUsdaKey().then(setUsda);
  }, []);

  const saveKey = async () => {
    try {
      await setSecret(`ai_key_${provider}`, keyInput);
      setKeyInfo(await getAiKey(provider));
      setKeyInput('');
      toast(t('ai.keySaved'));
    } catch (e) {
      toastError(e);
    }
  };

  // Lists models and runs one tiny generation, so a key that cannot generate shows why.
  const test = async () => {
    if (!keyInfo.key) return;
    setTesting(true);
    setCheck(null);
    try {
      const res = await testProvider(provider, keyInfo.key, settings.aiModel ?? null);
      setModels(res.models);
      setCheck({ ok: true, model: res.model });
    } catch (e) {
      setCheck({ ok: false, error: toAppError(e) });
    } finally {
      setTesting(false);
    }
  };

  const loadModels = async () => {
    if (!keyInfo.key) return;
    try {
      setModels(await PROVIDERS[provider].listModels(keyInfo.key));
    } catch (e) {
      toastError(e);
    }
  };

  const ocr: OcrProviderId = settings.ocrProvider ?? ENV.ocrProvider;
  const defaultModelLabel = provider === 'gemini' ? t('ai.modelAuto') : t('ai.modelDefault', { value: PROVIDERS[provider].defaultModel });

  return (
    <Screen header={<TopBar title={t('ai.title')} />}>
      <View style={styles.gutter}>
        <Notice tone="info" text={t('ai.help')} />
      </View>

      <SectionTitle title={t('ai.provider')} />
      <View style={styles.gutter}>
        <Segmented
          value={provider}
          onChange={(p) => {
            setModels(null);
            setKeyInput('');
            update({ aiProvider: p, aiModel: null });
          }}
          options={(Object.keys(PROVIDERS) as AIProviderId[]).map((id) => ({ value: id, label: PROVIDERS[id].label.split(' ').pop() ?? id }))}
        />
      </View>

      <SectionTitle title={t('ai.apiKey')} />
      <View style={styles.gutter}>
        {keyInfo.key ? (
          <ListRow
            title={maskKey(keyInfo.key)}
            subtitle={keyInfo.origin === 'env' ? t('ai.keyFromEnv') : t('ai.configured')}
            style={styles.flush}
            trailing={
              keyInfo.origin === 'app' ? (
                <Button
                  label={t('ai.removeKey')}
                  variant="text"
                  onPress={async () => {
                    await setSecret(`ai_key_${provider}`, null);
                    setKeyInfo(await getAiKey(provider));
                  }}
                />
              ) : undefined
            }
          />
        ) : (
          <Txt variant="bodySmall" tone="ink2">
            {t('ai.notConfigured')}
          </Txt>
        )}
        <Field placeholder={t('ai.apiKeyPlaceholder')} value={keyInput} onChangeText={setKeyInput} secureTextEntry autoCapitalize="none" autoCorrect={false} style={styles.mt} accessibilityLabel={t('ai.apiKey')} />
        <View style={styles.row}>
          <Button label={t('common.save')} onPress={saveKey} disabled={keyInput.trim().length < 10} />
          <Button label={t('ai.test')} variant="tonal" onPress={test} loading={testing} disabled={!keyInfo.key} />
          <Button label={t('ai.getKey')} variant="text" onPress={() => void Linking.openURL(KEY_HELP[provider])} />
        </View>
        {check ? (
          check.ok ? (
            <Notice tone="info" text={t('ai.testOk', { model: check.model })} style={styles.mt} />
          ) : (
            <Notice tone="error" text={t(`errors.${check.error.code}`)} detail={check.error.detail ?? null} style={styles.mt} />
          )
        ) : null}
      </View>

      <SectionTitle title={t('ai.model')} />
      <ListRow
        title={settings.aiModel ?? defaultModelLabel}
        subtitle={PROVIDERS[provider].label}
        chevron
        onPress={async () => {
          if (!models && keyInfo.key) await loadModels();
          setModelSheet(true);
        }}
      />

      <SectionTitle title={t('ai.ocr')} />
      <View style={styles.gutter}>
        <Txt variant="bodySmall" tone="ink2">
          {t('ai.ocrHelp')}
        </Txt>
        <Segmented
          style={styles.mt}
          value={ocr}
          onChange={(o) => update({ ocrProvider: o })}
          options={(['mlkit', 'google-vision', 'ai'] as OcrProviderId[]).map((id) => ({ value: id, label: t(`ai.ocrProviders.${id}`).split(' (')[0] }))}
        />
        {ocr === 'mlkit' && !isMlkitOcrAvailable() ? <Notice tone="warning" text={t('errors.ocr_unavailable')} style={styles.mt} /> : null}
        <Field label={t('ai.visionKey')} placeholder={vision ? maskKey(vision) : t('ai.apiKeyPlaceholder')} value={visionInput} onChangeText={setVisionInput} secureTextEntry autoCapitalize="none" style={styles.mt} />
        <Button
          label={t('common.save')}
          variant="tonal"
          style={styles.alignStart}
          disabled={!visionInput.trim()}
          onPress={async () => {
            await setSecret('google_vision_key', visionInput);
            setVision(await getGoogleVisionKey());
            setVisionInput('');
            toast(t('ai.keySaved'));
          }}
        />
      </View>

      <SectionTitle title={t('ai.usdaKey')} />
      <View style={styles.gutter}>
        <Txt variant="bodySmall" tone="ink2">
          {t('ai.usdaHelp')}
        </Txt>
        <Field placeholder={usda ? maskKey(usda) : t('ai.apiKeyPlaceholder')} value={usdaInput} onChangeText={setUsdaInput} secureTextEntry autoCapitalize="none" style={styles.mt} accessibilityLabel={t('ai.usdaKey')} />
        <Button
          label={t('common.save')}
          variant="tonal"
          style={styles.alignStart}
          disabled={!usdaInput.trim()}
          onPress={async () => {
            await setSecret('usda_key', usdaInput);
            setUsda(await getUsdaKey());
            setUsdaInput('');
            toast(t('ai.keySaved'));
          }}
        />
      </View>

      <Sheet visible={modelSheet} onClose={() => setModelSheet(false)} title={t('ai.loadModels')} scroll>
        <ChipRow style={styles.sheetChips}>
          <Chip label={defaultModelLabel} selected={!settings.aiModel} onPress={() => { update({ aiModel: null }); setModelSheet(false); }} />
        </ChipRow>
        {(models ?? []).map((m) => (
          <ListRow key={m} title={m} onPress={() => { update({ aiModel: m }); setModelSheet(false); }} trailing={settings.aiModel === m ? <Check size={20} color={c.semolaText} /> : undefined} />
        ))}
        {!models ? (
          <Txt variant="bodySmall" tone="ink2" style={styles.gutter}>
            {t('ai.notConfigured')}
          </Txt>
        ) : null}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  gutter: { paddingHorizontal: 20 },
  mt: { marginTop: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  flush: { paddingHorizontal: 0 },
  alignStart: { alignSelf: 'flex-start', marginTop: 8 },
  sheetChips: { paddingBottom: 8 },
});
