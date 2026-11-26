import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { repos } from '@/database/client';
import { useT } from '@/i18n';
import { atwaterKcal, roundTo } from '@/services/nutrition/calc';
import { useAppStore } from '@/stores/app';
import { confirmPastDayEdit } from '@/stores/past-day';
import { toast, toastError } from '@/stores/toast';
import { MEAL_TYPES, type MealType } from '@/types/domain';
import { todayKey } from '@/utils/date';
import { AppError } from '@/utils/errors';
import { Button, Field, NumberField, Screen, SectionTitle, TopBar, Txt } from '@/components/ui';
import { MealPicker, mealForNow } from '@/components/meals/MealParts';

/** Quick Add: calories and macros without a detailed food. */
export default function QuickAddScreen() {
  const { t } = useT();
  const params = useLocalSearchParams<{ date?: string; meal?: MealType }>();
  const [name, setName] = useState('');
  const [kcal, setKcal] = useState<number | null>(null);
  const [protein, setProtein] = useState<number | null>(null);
  const [carbs, setCarbs] = useState<number | null>(null);
  const [fat, setFat] = useState<number | null>(null);
  const [meal, setMeal] = useState<MealType>(params.meal && MEAL_TYPES.includes(params.meal) ? params.meal : mealForNow());
  const date = params.date ?? todayKey();
  const fromMacros = atwaterKcal({ protein, carbs, fat });

  const save = () => {
    const energy = kcal ?? (fromMacros != null ? roundTo(fromMacros, 0) : null);
    if (energy == null) {
      toastError(new AppError('incomplete_nutrition'));
      return;
    }
    confirmPastDayEdit(date, () => {
      try {
        const id = repos.diary.quickAdd({ date, mealType: meal, name: name.trim() || t('quickAdd.defaultName'), nutrients: { energyKcal: energy, protein, carbs, fat } });
        useAppStore.getState().setDate(date);
        router.dismissTo('/');
        toast(t('review.added', { meal: t(`meals.${meal}`) }), { label: t('common.undo'), onPress: () => repos.diary.deleteEntry(id) });
      } catch (e) {
        toastError(e);
      }
    });
  };

  return (
    <Screen header={<TopBar title={t('quickAdd.title')} />} footer={<Button label={t('review.addToDiary')} size="lg" onPress={save} disabled={kcal == null && fromMacros == null} />}>
      <View style={styles.gutter}>
        <Txt variant="body" tone="ink2">
          {t('quickAdd.help')}
        </Txt>
        <Field label={`${t('common.name')} (${t('common.optional')})`} placeholder={t('quickAdd.namePlaceholder')} value={name} onChangeText={setName} style={styles.mt} maxLength={80} />
        <NumberField label={t('goals.calories')} value={kcal} onChange={setKcal} decimals={0} max={10000} suffix="kcal" style={styles.mt} help={kcal == null && fromMacros != null ? `≈ ${Math.round(fromMacros)} kcal (${t('sources.calculated')})` : undefined} />
        <View style={styles.row}>
          <NumberField label={t('nutrients.protein')} value={protein} onChange={setProtein} suffix="g" max={500} style={styles.flex} />
          <NumberField label={t('nutrients.carbs')} value={carbs} onChange={setCarbs} suffix="g" max={1000} style={styles.flex} />
          <NumberField label={t('nutrients.fat')} value={fat} onChange={setFat} suffix="g" max={500} style={styles.flex} />
        </View>
      </View>
      <SectionTitle title={t('review.meal')} />
      <MealPicker value={meal} onChange={setMeal} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  gutter: { paddingHorizontal: 20 },
  mt: { marginTop: 16 },
  row: { flexDirection: 'row', gap: 10, marginTop: 16 },
  flex: { flex: 1 },
});
