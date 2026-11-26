import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { useFormat } from '@/hooks/useFormat';
import { atwaterKcal, completeNutrients, roundTo } from '@/services/nutrition/calc';
import { computePortion, defaultPortion } from '@/services/nutrition/portions';
import { fieldsWithIssues, hasBlockingIssue, validatePer100 } from '@/services/nutrition/validation';
import { askPastDayEdit } from '@/stores/past-day';
import { toastError } from '@/stores/toast';
import { useTheme } from '@/theme';
import type { EntrySource, FoodSource, MealType, NutrientKey, NutrientValues, NutritionBasis, PortionContext, PortionUnit, ValueSources } from '@/types/domain';
import { AppError } from '@/utils/errors';
import { Button, Field, Notice, ProvenanceMark, SectionTitle, ToggleRow, Txt } from '@/components/ui';
import { NutrientTable, ProvenanceLegend } from '@/components/nutrition/NutrientTable';
import { PortionPicker, type QuickPortion } from '@/components/food/PortionPicker';
import { MealPicker } from '@/components/meals/MealParts';
import { saveScannedFood } from './save';

export interface LogFormInitial {
  name: string;
  brand?: string | null;
  per100: NutrientValues;
  sources: ValueSources;
  basis: NutritionBasis;
  ctx: PortionContext;
  dataSource: EntrySource;
  isEstimated: boolean;
  foodSource: FoodSource;
  barcode?: string | null;
  ingredientsText?: string | null;
  allergens?: string[];
  additives?: string[];
  photoUri?: string | null;
  bounded?: NutrientKey[];
  confidence?: number | null;
  saveAsFoodDefault?: boolean;
  date: string;
  meal: MealType;
}

/**
 * Shared confirmation form: everything the scanner read stays editable, anomalies
 * are flagged and must be confirmed, nothing is saved without the user's tap on
 * "Aggiungi al diario".
 */
export function LogForm({ initial, header, onSaved }: { initial: LogFormInitial; header?: ReactNode; onSaved?: () => void }) {
  const { c } = useTheme();
  const { t } = useT();
  const { energy, grams } = useFormat();
  const [name, setName] = useState(initial.name);
  const [brand, setBrand] = useState(initial.brand ?? '');
  const [per100, setPer100] = useState<NutrientValues>(initial.per100);
  const [sources, setSources] = useState<ValueSources>(initial.sources);
  const start = defaultPortion(initial.ctx);
  const [amount, setAmount] = useState<number | null>(start.amount);
  const [unit, setUnit] = useState<PortionUnit>(start.unit);
  const [meal, setMeal] = useState<MealType>(initial.meal);
  const [saveAsFood, setSaveAsFood] = useState(initial.saveAsFoodDefault ?? true);
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  const issues = useMemo(() => validatePer100(per100), [per100]);
  const flagged = useMemo(() => fieldsWithIssues(issues.filter((i) => i.code !== 'missing_energy')), [issues]);
  const blocking = hasBlockingIssue(issues);
  const warnings = issues.filter((i) => i.code !== 'missing_energy');
  const portion = amount != null ? computePortion(per100, amount, unit, initial.ctx) : null;
  const unitLabel = initial.basis === '100ml' ? 'ml' : 'g';

  const quick: QuickPortion[] = [];
  if (initial.ctx.servingAmount) quick.push({ label: `${initial.ctx.servingLabel ?? t('units.serving')} (${grams(initial.ctx.servingAmount)} ${unitLabel})`, amount: 1, unit: 'serving' });
  if (initial.ctx.packageAmount) quick.push({ label: `${t('units.package')} (${grams(initial.ctx.packageAmount)} ${unitLabel})`, amount: 1, unit: 'package' });
  quick.push({ label: `100 ${unitLabel}`, amount: 100, unit: initial.basis === '100ml' ? 'ml' : 'g' });

  const editValue = (key: NutrientKey, value: number | null) => {
    setPer100((p) => ({ ...p, [key]: value }));
    setSources((s) => ({ ...s, [key]: 'manual' }));
    setConfirmed(false);
  };

  const deriveEnergy = () => {
    const kcal = atwaterKcal(per100);
    if (kcal == null) return;
    const { values, sources: src } = completeNutrients({ ...per100, energyKcal: roundTo(kcal, 0), energyKj: null }, { ...sources, energyKcal: 'calculated' });
    setPer100(values);
    setSources(src);
  };

  const save = async () => {
    if (!name.trim()) {
      setNameError(t('validation.nameRequired'));
      return;
    }
    if (per100.energyKcal == null) {
      toastError(new AppError('incomplete_nutrition'));
      return;
    }
    if (!amount || amount <= 0 || !portion) {
      toastError(new AppError('validation'));
      return;
    }
    if (!(await askPastDayEdit(initial.date))) return;
    setSaving(true);
    try {
      await saveScannedFood({
        name: name.trim(),
        brand: brand.trim() || null,
        per100,
        sources,
        basis: initial.basis,
        ctx: initial.ctx,
        amount,
        unit,
        date: initial.date,
        meal,
        dataSource: Object.values(sources).some((s) => s === 'manual') && initial.dataSource !== 'estimated' ? 'manual' : initial.dataSource,
        isEstimated: initial.isEstimated,
        confidence: initial.confidence,
        saveAsFood,
        foodSource: initial.foodSource,
        barcode: initial.barcode,
        ingredientsText: initial.ingredientsText,
        allergens: initial.allergens,
        additives: initial.additives,
        photoUri: initial.photoUri,
      });
      onSaved?.();
    } catch (e) {
      toastError(e);
    } finally {
      setSaving(false);
    }
  };

  const legendSources = Object.values(sources).filter(Boolean) as EntrySource[];
  const consumedKcal = portion?.nutrients.energyKcal ?? null;
  const e = energy(consumedKcal);

  return (
    <View style={styles.wrap}>
      {header}
      <View style={styles.gutter}>
        <Field label={t('review.nameLabel')} value={name} onChangeText={(v) => { setName(v); setNameError(null); }} placeholder={t('review.namePlaceholder')} error={nameError} maxLength={120} />
        <Field label={`${t('common.brand')} (${t('common.optional')})`} value={brand} onChangeText={setBrand} maxLength={80} style={styles.mt} />
      </View>

      {warnings.length > 0 ? (
        <View style={[styles.gutter, styles.issues]}>
          <Notice tone="warning">
            <Txt variant="bodyStrong">{t('review.issuesTitle')}</Txt>
            {warnings.map((i) => (
              <Txt key={i.code} variant="bodySmall" style={styles.issueLine}>
                {`• ${t(`issues.${i.code}`, { ...(i.detail ?? {}), field: t(`nutrients.${i.fields[0]}`) })}`}
              </Txt>
            ))}
          </Notice>
          {blocking ? <ToggleRow label={t('review.issueConfirm')} value={confirmed} onChange={setConfirmed} /> : null}
        </View>
      ) : null}

      <SectionTitle title={t('review.nutrientsPer100', { unit: unitLabel })} />
      <View style={styles.gutter}>
        <NutrientTable
          values={per100}
          sources={sources}
          header={unitLabel === 'ml' ? t('common.perHundredMl') : t('common.perHundredG')}
          editable
          onChange={editValue}
          flagged={flagged}
          bounded={initial.bounded}
        />
        {per100.energyKcal == null && atwaterKcal(per100) != null ? (
          <Button label={`${t('food.requiredEnergy')} · ${t('sources.calculated')}`} variant="text" onPress={deriveEnergy} style={styles.alignStart} />
        ) : null}
        <ProvenanceLegend sources={legendSources} style={styles.legend} />
      </View>

      <SectionTitle title={t('review.youAte')} />
      <View style={styles.gutter}>
        <PortionPicker
          ctx={initial.ctx}
          amount={amount}
          unit={unit}
          onChange={(a, u) => {
            setAmount(a);
            setUnit(u);
          }}
          quick={quick}
        />
        {portion ? (
          <View style={[styles.totalRow, { borderColor: c.line }]}>
            <View style={styles.flex}>
              <Txt variant="caption" tone="ink2">
                {t('review.perPortionTotal')}
              </Txt>
              <Txt variant="bodySmall" tone="ink2" tabular>
                {`P ${grams(portion.nutrients.protein)} g · C ${grams(portion.nutrients.carbs)} g · G ${grams(portion.nutrients.fat)} g`}
              </Txt>
            </View>
            {initial.isEstimated ? <ProvenanceMark source="estimated" /> : null}
            <Txt variant="titleLarge" tabular>
              {e.value} <Txt variant="caption" tone="ink2">{e.unit}</Txt>
            </Txt>
          </View>
        ) : null}
      </View>

      <SectionTitle title={t('review.meal')} />
      <MealPicker value={meal} onChange={setMeal} />
      <ToggleRow label={t('review.saveAsFood')} help={t('review.saveAsFoodHelp')} value={saveAsFood} onChange={setSaveAsFood} />

      <View style={[styles.gutter, styles.cta]}>
        <Button label={t('review.addToDiary')} size="lg" onPress={save} loading={saving} disabled={(blocking && !confirmed) || !amount} testID="add-to-diary" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingBottom: 8 },
  gutter: { paddingHorizontal: 20 },
  flex: { flex: 1 },
  mt: { marginTop: 12 },
  issues: { marginTop: 16, gap: 4 },
  issueLine: { marginTop: 4 },
  legend: { marginTop: 12 },
  alignStart: { alignSelf: 'flex-start' },
  totalRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  cta: { marginTop: 20 },
});
