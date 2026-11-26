import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { repos } from '@/database/client';
import { useT } from '@/i18n';
import { GOAL_LIMITS, kcalFromMacroGoals, suggestGoals, validateGoal, type GoalField } from '@/services/nutrition/goals';
import { useAppStore, useSettings } from '@/stores/app';
import { toast } from '@/stores/toast';
import { useTheme } from '@/theme';
import type { ActivityLevel, GoalIntent, GoalProfile } from '@/types/domain';
import { todayKey } from '@/utils/date';
import { Button, Card, Chip, ChipRow, NumberField, Screen, SectionTitle, Segmented, TopBar, Txt } from '@/components/ui';

const FIELDS: { key: GoalField; label: string; suffix: string }[] = [
  { key: 'calories', label: 'goals.calories', suffix: 'kcal' },
  { key: 'protein', label: 'goals.protein', suffix: 'g' },
  { key: 'carbs', label: 'goals.carbs', suffix: 'g' },
  { key: 'fat', label: 'goals.fat', suffix: 'g' },
  { key: 'fiber', label: 'goals.fiber', suffix: 'g' },
  { key: 'waterMl', label: 'goals.water', suffix: 'ml' },
];

export default function GoalsScreen() {
  const { c } = useTheme();
  const { t } = useT();
  const settings = useSettings();
  const current = repos.profile.goalsFor(todayKey());
  const [values, setValues] = useState<Record<GoalField, number | null>>({
    calories: current.calories,
    protein: current.protein,
    carbs: current.carbs,
    fat: current.fat,
    fiber: current.fiber,
    waterMl: current.waterMl,
  });
  const [profile, setProfile] = useState<GoalProfile>(settings.goalProfile);
  const suggestion = suggestGoals(profile);
  const macroKcal = kcalFromMacroGoals({ protein: values.protein ?? 0, carbs: values.carbs ?? 0, fat: values.fat ?? 0 });
  const invalid = FIELDS.some((f) => values[f.key] == null || !validateGoal(f.key, values[f.key] as number));

  const save = () => {
    if (invalid) return;
    // A calorie goal equal to the app's estimate from these data counts as calculated by the app:
    // Progressi then measures deficit and surplus against that maintenance, otherwise against the goal.
    const calculated = suggestion != null && Math.round(values.calories as number) === suggestion.goals.calories;
    repos.profile.setGoals(
      {
        calories: values.calories as number,
        protein: values.protein as number,
        carbs: values.carbs as number,
        fat: values.fat as number,
        fiber: values.fiber as number,
        waterMl: values.waterMl as number,
      },
      undefined,
      calculated ? { source: 'suggested', maintenanceKcal: suggestion.maintenanceKcal } : { source: 'manual' },
    );
    useAppStore.getState().updateSettings({ goalProfile: profile });
    toast(t('goals.saved'));
    router.back();
  };

  const setP = (patch: Partial<GoalProfile>) => setProfile((p) => ({ ...p, ...patch }));

  return (
    <Screen header={<TopBar title={t('goals.title')} />} footer={<Button label={t('common.save')} size="lg" onPress={save} disabled={invalid} />}>
      <Txt variant="body" tone="ink2" style={styles.gutter}>
        {t('goals.help')}
      </Txt>
      <View style={[styles.gutter, styles.grid]}>
        {FIELDS.map((f) => {
          const v = values[f.key];
          const bad = v != null && !validateGoal(f.key, v);
          return (
            <NumberField
              key={f.key}
              label={t(f.label)}
              value={v}
              onChange={(n) => setValues((s) => ({ ...s, [f.key]: n }))}
              decimals={0}
              max={GOAL_LIMITS[f.key].max}
              suffix={f.suffix}
              error={bad || v == null ? t('goals.outOfRange') : null}
              style={styles.half}
            />
          );
        })}
      </View>
      <Txt variant="bodySmall" tone={Math.abs(macroKcal - (values.calories ?? 0)) > 100 ? 'ink' : 'ink2'} style={[styles.gutter, styles.mt]} tabular>
        {t('goals.macroCheck', { kcal: Math.round(macroKcal) })}
      </Txt>

      <SectionTitle title={t('goals.suggestTitle')} />
      <View style={styles.gutter}>
        <Txt variant="bodySmall" tone="ink2">
          {t('goals.suggestHelp')}
        </Txt>
        <Segmented
          style={styles.mt}
          value={profile.sex ?? 'female'}
          onChange={(sex) => setP({ sex })}
          options={[
            { value: 'female', label: t('goals.female') },
            { value: 'male', label: t('goals.male') },
          ]}
        />
        <View style={[styles.grid, styles.mt]}>
          <NumberField label={t('goals.age')} value={profile.ageYears ?? null} onChange={(v) => setP({ ageYears: v })} decimals={0} max={120} style={styles.third} />
          <NumberField label={t('goals.height')} value={profile.heightCm ?? null} onChange={(v) => setP({ heightCm: v })} decimals={0} max={250} style={styles.third} />
          <NumberField label={t('goals.weightKg')} value={profile.weightKg ?? null} onChange={(v) => setP({ weightKg: v })} decimals={1} max={400} style={styles.third} />
        </View>
      </View>
      <Txt variant="label" tone="ink2" style={[styles.gutter, styles.mt]}>
        {t('goals.activity')}
      </Txt>
      <ChipRow>
        {(['sedentary', 'light', 'moderate', 'active', 'very_active'] as ActivityLevel[]).map((a) => (
          <Chip key={a} label={t(`goals.activities.${a}`)} selected={profile.activity === a} onPress={() => setP({ activity: a })} />
        ))}
      </ChipRow>
      <Txt variant="label" tone="ink2" style={styles.gutter}>
        {t('goals.intent')}
      </Txt>
      <ChipRow>
        {(['maintain', 'gentle_loss', 'gentle_gain'] as GoalIntent[]).map((i) => (
          <Chip key={i} label={t(`goals.intents.${i}`)} selected={(profile.intent ?? 'maintain') === i} onPress={() => setP({ intent: i })} />
        ))}
      </ChipRow>
      <View style={styles.gutter}>
        {suggestion ? (
          <Card tone={2} style={styles.mt}>
            <Txt variant="title" tabular>
              {t('goals.suggestion', { kcal: suggestion.goals.calories, p: suggestion.goals.protein, c: suggestion.goals.carbs, f: suggestion.goals.fat })}
            </Txt>
            <Txt variant="bodySmall" tone="ink2" style={styles.mt6}>
              {t('goals.suggestionDetail', { resting: suggestion.restingKcal, maintenance: suggestion.maintenanceKcal })}
            </Txt>
            <Button
              label={t('goals.apply')}
              variant="tonal"
              style={styles.apply}
              onPress={() => setValues({ calories: suggestion.goals.calories, protein: suggestion.goals.protein, carbs: suggestion.goals.carbs, fat: suggestion.goals.fat, fiber: suggestion.goals.fiber, waterMl: suggestion.goals.waterMl })}
            />
          </Card>
        ) : (
          <Txt variant="bodySmall" tone="ink3" style={styles.mt}>
            {t('goals.suggestIncomplete')}
          </Txt>
        )}
      </View>
      <View style={{ height: 8, backgroundColor: c.ground }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  gutter: { paddingHorizontal: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
  half: { width: '47%', flexGrow: 1 },
  third: { width: '30%', flexGrow: 1 },
  mt: { marginTop: 12 },
  mt6: { marginTop: 6 },
  apply: { alignSelf: 'flex-start', marginTop: 12 },
});
