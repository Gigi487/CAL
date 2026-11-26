import { router, useLocalSearchParams } from 'expo-router';
import { Bookmark, BookmarkCheck, GitCompareArrows, PenLine, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { repos } from '@/database/client';
import { portionContextOf } from '@/database/mappers';
import { useFood } from '@/hooks/useData';
import { useDbQuery } from '@/hooks/useDbQuery';
import { useFormat } from '@/hooks/useFormat';
import { useT } from '@/i18n';
import { nutrientDensity } from '@/services/nutrition/calc';
import { computePortion, defaultPortion, toBaseQuantity } from '@/services/nutrition/portions';
import { useAppStore } from '@/stores/app';
import { confirmPastDayEdit } from '@/stores/past-day';
import { toast, toastError } from '@/stores/toast';
import { useTheme } from '@/theme';
import { MEAL_TYPES, PORTION_UNITS, type EntrySource, type MealType, type PortionUnit } from '@/types/domain';
import { entrySourceForFood } from '@/features/food/source';
import { todayKey } from '@/utils/date';
import { Button, Card, ConfirmDialog, EmptyState, ProvenanceMark, Screen, SectionTitle, TopBar, Txt } from '@/components/ui';
import { NutrientTable, ProvenanceLegend } from '@/components/nutrition/NutrientTable';
import { MacroBand } from '@/components/nutrition/Summary';
import { PortionPicker, type QuickPortion } from '@/components/food/PortionPicker';
import { IngredientAnalysisView } from '@/components/food/IngredientAnalysisView';
import { FoodSearchSheet } from '@/components/food/FoodSearchSheet';
import { MealPicker, mealForNow } from '@/components/meals/MealParts';

export default function FoodDetailScreen() {
  const { c, radius } = useTheme();
  const { t, lang } = useT();
  const { energy, grams, num, quantity } = useFormat();
  const params = useLocalSearchParams<{ id: string; date?: string; meal?: MealType; amount?: string; unit?: PortionUnit }>();
  const food = useFood(params.id);
  const portions = useDbQuery(() => repos.foods.portions(params.id), [params.id], ['foods']);
  const usage = useDbQuery(() => repos.foods.usageOf(params.id), [params.id], ['usage']);
  const date = params.date ?? todayKey();
  const [meal, setMeal] = useState<MealType>(params.meal && MEAL_TYPES.includes(params.meal) ? params.meal : (usage?.lastMealType as MealType) ?? mealForNow());
  const ctx = food ? portionContextOf(food) : { basis: '100g' as const };
  const initial = useMemo(() => {
    if (params.amount && params.unit && PORTION_UNITS.includes(params.unit) && toBaseQuantity(Number(params.amount), params.unit, ctx)) {
      return { amount: Number(params.amount), unit: params.unit };
    }
    return defaultPortion(ctx, usage ? { amount: usage.lastAmount, unit: usage.lastUnit } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [food?.id]);
  const [amount, setAmount] = useState<number | null>(initial.amount);
  const [unit, setUnit] = useState<PortionUnit>(initial.unit);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [comparing, setComparing] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!food) {
    return (
      <Screen header={<TopBar title={t('food.title')} />}>
        <EmptyState title={t('food.notFound')} action={{ label: t('common.back'), onPress: () => router.back() }} />
      </Screen>
    );
  }

  const displayName = lang === 'en' && food.source === 'generic' && food.altName ? food.altName : food.name;
  const unitLabel = food.basis === '100ml' ? 'ml' : 'g';
  const portion = amount ? computePortion(food.nutrients, amount, unit, ctx) : null;
  const e = energy(portion?.nutrients.energyKcal);
  const density = nutrientDensity(food.nutrients);
  const quick: QuickPortion[] = [
    ...portions.map((p) => ({ label: `${p.label} (${grams(p.amount)} ${unitLabel})`, amount: p.amount, unit: (food.basis === '100ml' ? 'ml' : 'g') as PortionUnit })),
    ...(usage?.lastAmount && usage.lastUnit ? [{ label: quantity(usage.lastAmount, usage.lastUnit as PortionUnit, food.servingLabel), amount: usage.lastAmount, unit: usage.lastUnit as PortionUnit }] : []),
  ];
  const sourceLabel = [t(`sources.${food.source}`), food.brand, food.barcodes[0]].filter(Boolean).join(' · ');

  const add = () => {
    if (!amount || !portion) return;
    confirmPastDayEdit(date, () => {
      setSaving(true);
      try {
        const id = repos.diary.addEntry({
          date,
          mealType: meal,
          foodId: food.id,
          recipeId: food.recipeId,
          name: displayName,
          brand: food.brand,
          amount,
          unit,
          per100: food.nutrients,
          basis: food.basis,
          portionContext: ctx,
          dataSource: entrySourceForFood(food),
          valueSources: food.valueSources,
          isEstimated: food.isEstimated,
        });
        useAppStore.getState().setDate(date);
        router.dismissTo('/');
        toast(t('review.added', { meal: t(`meals.${meal}`) }), { label: t('common.undo'), onPress: () => repos.diary.deleteEntry(id) });
      } catch (err) {
        toastError(err);
      } finally {
        setSaving(false);
      }
    });
  };

  return (
    <Screen
      header={
        <TopBar
          title={displayName}
          subtitle={food.brand ?? undefined}
          actions={[
            { icon: food.isFavorite ? BookmarkCheck : Bookmark, label: food.isFavorite ? t('food.unfavorite') : t('food.favorite'), onPress: () => repos.foods.setFavorite(food.id, !food.isFavorite), color: food.isFavorite ? c.semolaText : undefined },
            { icon: GitCompareArrows, label: t('food.compare'), onPress: () => setComparing(true) },
            { icon: PenLine, label: t('food.editFood'), onPress: () => router.push({ pathname: '/food/edit', params: { id: food.id } }) },
          ]}
        />
      }
      footer={
        <View style={styles.footer}>
          <MealPicker value={meal} onChange={setMeal} inset={0} />
          <Button label={`${t('food.addToDiary')} · ${e.value} ${e.unit}`} size="lg" onPress={add} loading={saving} disabled={!portion} />
        </View>
      }
    >
      {food.imageUri ? <Image source={{ uri: food.imageUri }} style={[styles.image, { borderRadius: radius.lg, backgroundColor: c.surface2 }]} resizeMode="contain" /> : null}
      <View style={styles.meta}>
        <ProvenanceMark source={entrySourceForFood(food)} />
        <Txt variant="bodySmall" tone="ink2" numberOfLines={2} style={styles.flex}>
          {sourceLabel}
          {food.isEstimated ? ` · ${t('food.estimatedFood')}` : food.isVerified ? ` · ${t('food.verified')}` : ''}
        </Txt>
      </View>

      <SectionTitle title={t('food.portion')} />
      <View style={styles.gutter}>
        <PortionPicker
          ctx={ctx}
          amount={amount}
          unit={unit}
          onChange={(a, u) => {
            setAmount(a);
            setUnit(u);
          }}
          quick={quick}
        />
      </View>

      <Card style={styles.summary}>
        <View style={styles.summaryRow}>
          <View style={styles.flex}>
            <Txt variant="caption" tone="ink2">
              {amount ? t('food.forQuantity', { value: quantity(amount, unit, ctx.servingLabel) }) : ''}
            </Txt>
            <MacroBand values={portion?.nutrients ?? {}} width="90%" height={6} style={styles.mt6} />
          </View>
          <Txt variant="numeral" tabular>
            {e.value}
            <Txt variant="caption" tone="ink2">{` ${e.unit}`}</Txt>
          </Txt>
        </View>
      </Card>

      <SectionTitle title={t('food.nutrition')} />
      <View style={styles.gutter}>
        <NutrientTable
          values={food.nutrients}
          sources={food.valueSources}
          defaultSource={entrySourceForFood(food)}
          header={t('food.per100', { unit: unitLabel })}
          second={portion ? { header: `${num(portion.baseQuantity)} ${unitLabel}`, values: portion.nutrients } : undefined}
        />
        <ProvenanceLegend sources={[...new Set(Object.values(food.valueSources))] as EntrySource[]} style={styles.mt12} />
      </View>

      {density ? (
        <View style={[styles.gutter, styles.mt16]}>
          <Txt variant="label" tone="ink2">
            {t('food.density')}
          </Txt>
          <Txt variant="body" tabular style={styles.mt6}>
            {t('food.densityProtein', { value: num(density.proteinPer100Kcal, 1) })}
            {'\n'}
            {t('food.densityFiber', { value: num(density.fiberPer100Kcal, 1) })}
          </Txt>
        </View>
      ) : null}

      {food.ingredientsText || food.allergens.length ? (
        <>
          <SectionTitle title={t('food.ingredientsAnalysis')} />
          <IngredientAnalysisView text={food.ingredientsText} extraAllergens={food.allergens} style={styles.gutter} />
        </>
      ) : null}

      {food.isUserCreated || food.source === 'openfoodfacts' || food.source === 'usda' ? (
        <Button label={t('food.deleteFood')} variant="text" icon={Trash2} onPress={() => setConfirmDelete(true)} style={styles.delete} />
      ) : null}

      <ConfirmDialog
        visible={confirmDelete}
        title={t('food.deleteFood')}
        body={t('food.deleteFoodBody')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          repos.foods.delete(food.id);
          router.back();
        }}
      />
      <FoodSearchSheet
        visible={comparing}
        title={t('compare.pickSecond')}
        onClose={() => setComparing(false)}
        onPick={(other) => {
          setComparing(false);
          router.push({ pathname: '/compare', params: { a: food.id, b: other.id } });
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gutter: { paddingHorizontal: 20 },
  image: { height: 160, marginHorizontal: 20, marginBottom: 8 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, minHeight: 32 },
  summary: { marginHorizontal: 20, marginTop: 16 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  footer: { gap: 8 },
  mt6: { marginTop: 6 },
  mt12: { marginTop: 12 },
  mt16: { marginTop: 16 },
  delete: { alignSelf: 'center', marginTop: 24 },
});
