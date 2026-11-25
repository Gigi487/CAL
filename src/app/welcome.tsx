import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { repos } from '@/database/client';
import { useT } from '@/i18n';
import { DEFAULT_GOALS } from '@/services/nutrition/goals';
import { useAppStore } from '@/stores/app';
import { useTheme } from '@/theme';
import { Button, Field, NumberField, Screen, Txt } from '@/components/ui';
import { DayJar } from '@/components/nutrition/DayJar';

/** First run: a name and an energy goal, both optional. */
export default function WelcomeScreen() {
  const { c } = useTheme();
  const { t } = useT();
  const [name, setName] = useState('');
  const [kcal, setKcal] = useState<number | null>(DEFAULT_GOALS.calories);

  const finish = (save: boolean) => {
    const update = useAppStore.getState().updateSettings;
    if (save) {
      if (kcal && kcal >= 800 && kcal <= 6000) {
        const ratio = kcal / DEFAULT_GOALS.calories;
        repos.profile.setGoals({
          ...DEFAULT_GOALS,
          calories: kcal,
          carbs: Math.round(DEFAULT_GOALS.carbs * ratio),
          fat: Math.round(DEFAULT_GOALS.fat * ratio),
          protein: Math.round(DEFAULT_GOALS.protein * ratio),
          fiber: DEFAULT_GOALS.fiber,
        });
      }
      update({ name: name.trim(), onboarded: true });
    } else {
      update({ onboarded: true });
    }
    router.replace('/');
  };

  return (
    <Screen
      footer={
        <View style={styles.actions}>
          <Button label={t('welcome.skip')} variant="text" onPress={() => finish(false)} />
          <Button label={t('welcome.start')} size="lg" onPress={() => finish(true)} style={styles.flex} />
        </View>
      }
    >
      <View style={styles.hero}>
        <DayJar proteinKcal={360} carbsKcal={840} fatKcal={630} targetKcal={2400} width={96} height={176} />
        <View style={styles.flex}>
          <Txt variant="headline">{t('welcome.title')}</Txt>
          <Txt variant="body" tone="ink2" style={styles.mt}>
            {t('welcome.body')}
          </Txt>
        </View>
      </View>
      <View style={[styles.form, { borderTopColor: c.lineSoft }]}>
        <Field label={t('welcome.nameLabel')} value={name} onChangeText={setName} maxLength={60} autoFocus={false} />
        <NumberField label={t('welcome.goalsLabel')} help={t('welcome.goalsHelp')} value={kcal} onChange={setKcal} decimals={0} max={6000} suffix="kcal" style={styles.mt16} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { flexDirection: 'row', gap: 20, paddingHorizontal: 20, paddingTop: 32, alignItems: 'center' },
  mt: { marginTop: 8 },
  mt16: { marginTop: 16 },
  form: { marginTop: 32, paddingTop: 24, paddingHorizontal: 20, borderTopWidth: StyleSheet.hairlineWidth },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
