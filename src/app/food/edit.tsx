import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { repos } from '@/database/client';
import { useT } from '@/i18n';
import { computePortion, defaultPortion } from '@/services/nutrition/portions';
import { fieldsWithIssues, hasBlockingIssue, validatePer100 } from '@/services/nutrition/validation';
import { completeNutrients } from '@/services/nutrition/calc';
import { isValidBarcode, normalizeBarcode } from '@/services/external-food';
import { useAppStore } from '@/stores/app';
import { confirmPastDayEdit } from '@/stores/past-day';
import { toast, toastError } from '@/stores/toast';
import { FOOD_CATEGORIES, MEAL_TYPES, type FoodCategory, type MealType, type NutrientKey, type NutrientValues, type NutritionBasis, type PortionContext, type PortionUnit, type ValueSources } from '@/types/domain';
import { todayKey } from '@/utils/date';
import { AppError } from '@/utils/errors';
import { Button, Chip, ChipRow, Field, Notice, NumberField, Screen, SectionTitle, Segmented, ToggleRow, TopBar, Txt } from '@/components/ui';
import { NutrientTable } from '@/components/nutrition/NutrientTable';
import { PortionPicker } from '@/components/food/PortionPicker';
import { MealPicker, mealForNow } from '@/components/meals/MealParts';

/**
 * Manual food entry and editing. In "log" mode the same screen also records what was
 * eaten, so entering a food by hand is one screen, not two.
 */
export default function FoodEditScreen() {
  const { t } = useT();
  const params = useLocalSearchParams<{ id?: string; date?: string; meal?: MealType; log?: string; barcode?: string; name?: string }>();
  const existing = params.id ? repos.foods.getById(params.id) : null;
  const logMode = params.log === '1' && !existing;
  const [name, setName] = useState(existing?.name ?? params.name ?? '');
  const [brand, setBrand] = useState(existing?.brand ?? '');
  const [category, setCategory] = useState<FoodCategory>(existing?.category ?? 'other');
  const [basis, setBasis] = useState<NutritionBasis>(existing?.basis ?? '100g');
  const [per100, setPer100] = useState<NutrientValues>(existing?.nutrients ?? {});
  const [sources, setSources] = useState<ValueSources>(existing?.valueSources ?? {});
  const [serving, setServing] = useState<number | null>(existing?.servingSize ?? null);
  const [servingLabel, setServingLabel] = useState(existing?.servingLabel ?? '');
  const [piece, setPiece] = useState<number | null>(existing?.pieceWeight ?? null);
  const [pkg, setPkg] = useState<number | null>(existing?.packageSize ?? null);
  const [barcode, setBarcode] = useState(existing?.barcodes[0] ?? params.barcode ?? '');
  const [ingredients, setIngredients] = useState(existing?.ingredientsText ?? '');
  const [meal, setMeal] = useState<MealType>(params.meal && MEAL_TYPES.includes(params.meal) ? params.meal : mealForNow());
  const [saveFood, setSaveFood] = useState(true);
  const [confirmed, setConfirmed] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  const ctx: PortionContext = { basis, servingAmount: serving, servingLabel: servingLabel.trim() || null, pieceGrams: piece, packageAmount: pkg, density: basis === '100ml' ? 1 : null };
  const start = defaultPortion(ctx);
  const [amount, setAmount] = useState<number | null>(start.amount);
  const [unit, setUnit] = useState<PortionUnit>(start.unit);

  const issues = useMemo(() => validatePer100(per100), [per100]);
  const blocking = hasBlockingIssue(issues);
  const flagged = fieldsWithIssues(issues.filter((i) => i.code !== 'missing_energy'));
  const barcodeInvalid = barcode.trim() !== '' && !isValidBarcode(normalizeBarcode(barcode));
  const unitLabel = basis === '100ml' ? 'ml' : 'g';

  const save = () => {
    if (!name.trim()) {
      setNameError(t('validation.nameRequired'));
      return;
    }
    if (per100.energyKcal == null && per100.energyKj == null) {
      toastError(new AppError('incomplete_nutrition'));
      return;
    }
    const { values, sources: done } = completeNutrients(per100, sources);
    const input = {
      name: name.trim(),
      brand: brand.trim() || null,
      category,
      basis,
      nutrients: values,
      valueSources: done,
      servingSize: serving,
      servingUnit: serving ? unitLabel : null,
      servingLabel: servingLabel.trim() || null,
      pieceWeight: piece,
      packageSize: pkg,
      density: basis === '100ml' ? 1 : null,
      ingredientsText: ingredients.trim() || null,
      source: existing?.source ?? ('user' as const),
      sourceRef: existing?.sourceRef ?? null,
      isUserCreated: true,
      barcodes: barcode.trim() && !barcodeInvalid ? [normalizeBarcode(barcode)] : [],
    };
    try {
      if (existing) {
        repos.foods.update(existing.id, input);
        toast(t('food.saved'));
        router.back();
        return;
      }
      if (!logMode) {
        const id = repos.foods.create(input);
        toast(t('food.saved'));
        router.replace({ pathname: '/food/[id]', params: { id } });
        return;
      }
      if (!amount || !computePortion(values, amount, unit, ctx)) {
        toastError(new AppError('validation'));
        return;
      }
      const date = params.date ?? todayKey();
      confirmPastDayEdit(date, () => {
        try {
          const foodId = saveFood ? repos.foods.create(input) : null;
          const id = repos.diary.addEntry({
            date,
            mealType: meal,
            foodId,
            name: input.name,
            brand: input.brand,
            amount,
            unit,
            per100: values,
            basis,
            portionContext: ctx,
            dataSource: 'manual',
            valueSources: done,
          });
          useAppStore.getState().setDate(date);
          router.dismissTo('/');
          toast(t('review.added', { meal: t(`meals.${meal}`) }), { label: t('common.undo'), onPress: () => repos.diary.deleteEntry(id) });
        } catch (e) {
          toastError(e);
        }
      });
    } catch (e) {
      toastError(e);
    }
  };

  const setValue = (key: NutrientKey, value: number | null) => {
    setPer100((p) => ({ ...p, [key]: value }));
    setSources((s) => ({ ...s, [key]: 'manual' }));
    setConfirmed(false);
  };

  return (
    <Screen
      header={<TopBar title={existing ? t('food.editTitle') : t('food.newTitle')} />}
      footer={<Button label={logMode ? t('review.addToDiary') : t('common.save')} size="lg" onPress={save} disabled={blocking && !confirmed} />}
    >
      <View style={styles.gutter}>
        <Field label={t('common.name')} value={name} onChangeText={(v) => { setName(v); setNameError(null); }} error={nameError} autoFocus={!existing} maxLength={120} />
        <Field label={`${t('common.brand')} (${t('common.optional')})`} value={brand} onChangeText={setBrand} style={styles.mt} maxLength={80} />
      </View>

      <SectionTitle title={t('food.category')} />
      <ChipRow>
        {FOOD_CATEGORIES.map((cat) => (
          <Chip key={cat} label={t(`categories.${cat}`)} selected={category === cat} onPress={() => setCategory(cat)} />
        ))}
      </ChipRow>

      <SectionTitle title={t('food.basis')} />
      <View style={styles.gutter}>
        <Segmented
          value={basis}
          onChange={setBasis}
          options={[
            { value: '100g', label: t('common.perHundredG') },
            { value: '100ml', label: t('common.perHundredMl') },
          ]}
        />
        <NutrientTable values={per100} sources={sources} header={basis === '100ml' ? t('common.perHundredMl') : t('common.perHundredG')} editable onChange={setValue} flagged={flagged} style={styles.mt} />
        {issues.filter((i) => i.code !== 'missing_energy').length ? (
          <Notice tone="warning" style={styles.mt}>
            {issues
              .filter((i) => i.code !== 'missing_energy')
              .map((i) => (
                <Txt key={i.code} variant="bodySmall">
                  {`• ${t(`issues.${i.code}`, { ...(i.detail ?? {}), field: t(`nutrients.${i.fields[0]}`) })}`}
                </Txt>
              ))}
          </Notice>
        ) : null}
        {blocking ? <ToggleRow label={t('review.issueConfirm')} value={confirmed} onChange={setConfirmed} /> : null}
      </View>

      <SectionTitle title={t('food.portion')} />
      <View style={[styles.gutter, styles.grid]}>
        <NumberField label={t('food.servingSize')} value={serving} onChange={setServing} suffix={unitLabel} style={styles.half} />
        <Field label={t('food.servingLabel')} value={servingLabel} onChangeText={setServingLabel} placeholder={t('food.servingLabelPlaceholder')} style={styles.half} maxLength={40} />
        <NumberField label={t('food.pieceWeight')} value={piece} onChange={setPiece} suffix="g" style={styles.half} />
        <NumberField label={t('food.packageSize')} value={pkg} onChange={setPkg} suffix={unitLabel} style={styles.half} />
      </View>

      <View style={[styles.gutter, styles.mt]}>
        <Field label={t('food.barcode')} value={barcode} onChangeText={setBarcode} keyboardType="number-pad" error={barcodeInvalid ? t('validation.barcode') : null} maxLength={14} />
        <Field label={t('food.ingredients')} value={ingredients} onChangeText={setIngredients} multiline style={styles.mt} maxLength={4000} />
      </View>

      {logMode ? (
        <>
          <SectionTitle title={t('review.youAte')} />
          <View style={styles.gutter}>
            <PortionPicker ctx={ctx} amount={amount} unit={unit} onChange={(a, u) => { setAmount(a); setUnit(u); }} />
          </View>
          <SectionTitle title={t('review.meal')} />
          <MealPicker value={meal} onChange={setMeal} />
          <ToggleRow label={t('review.saveAsFood')} help={t('review.saveAsFoodHelp')} value={saveFood} onChange={setSaveFood} />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  gutter: { paddingHorizontal: 20 },
  mt: { marginTop: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  half: { width: '47%', flexGrow: 1 },
});
