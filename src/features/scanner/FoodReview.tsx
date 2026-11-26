import { router } from 'expo-router';
import { Plus, RotateCcw, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { useFormat } from '@/hooks/useFormat';
import type { FoodRecognition } from '@/services/ai/schemas';
import { roundTo, scaleNutrients, sumNutrients } from '@/services/nutrition/calc';
import { toastError } from '@/stores/toast';
import { useTheme } from '@/theme';
import type { MealType, NutrientValues, ValueSources } from '@/types/domain';
import { Button, Field, IconButton, Notice, NumberField, ProvenanceMark, SectionTitle, Segmented, Sheet, Tap, ToggleRow, Txt } from '@/components/ui';
import { NutrientTable, ProvenanceLegend } from '@/components/nutrition/NutrientTable';
import { MacroBand } from '@/components/nutrition/Summary';
import { FoodSearchSheet } from '@/components/food/FoodSearchSheet';
import { MealPicker } from '@/components/meals/MealParts';
import { itemFromMatch, type ReviewItem } from './pipeline';
import { askPastDayEdit } from '@/stores/past-day';
import { keepPhoto, saveManyEntries, saveScannedFood } from './save';
import type { ScanSession } from './store';

function ItemRow({ item, onChange, onRemove, onRematch, onEditValues }: { item: ReviewItem; onChange: (i: ReviewItem) => void; onRemove: () => void; onRematch: () => void; onEditValues: () => void }) {
  const { c, radius } = useTheme();
  const { t } = useT();
  const { num } = useFormat();
  const kcal = (item.per100.energyKcal ?? 0) * (item.grams / 100);
  return (
    <View style={[styles.item, { backgroundColor: c.surface1, borderRadius: radius.lg }]}>
      <View style={styles.itemHead}>
        <Field value={item.name} onChangeText={(name) => onChange({ ...item, name })} style={styles.flex} accessibilityLabel={t('common.name')} maxLength={80} />
        <IconButton icon={X} label={t('review.removeIngredient')} onPress={onRemove} color={c.ink2} />
      </View>
      <View style={styles.itemQty}>
        <NumberField value={item.grams} onChange={(g) => onChange({ ...item, grams: g ?? 0 })} stepper step={10} decimals={0} max={3000} suffix="g" style={styles.flex} accessibilityLabel={t('review.estimatedWeight')} />
      </View>
      <View style={styles.itemMeta}>
        <ProvenanceMark source="estimated" width={14} />
        <Txt variant="caption" tone="ink2" style={styles.flex} numberOfLines={2}>
          {[
            t('review.confidence', { value: Math.round(item.confidence * 100) }),
            item.cookingMethod ? t('review.cookingMethod', { value: item.cookingMethod }) : null,
            item.isCondiment ? t('review.condiment') : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </Txt>
        <Txt variant="bodyStrong" tabular>
          {num(kcal)} kcal
        </Txt>
      </View>
      <Tap onPress={onRematch} scale={1} ripple={false} style={styles.itemSource} accessibilityLabel={`${item.origin === 'database' ? t('review.matchedDb', { name: item.matchedName ?? '' }) : t('review.aiValues')}. ${t('review.changeMatch')}`}>
        <ProvenanceMark source={item.origin === 'database' ? 'database' : 'estimated'} width={14} />
        <Txt variant="caption" tone="ink2" numberOfLines={1} style={styles.flex}>
          {item.origin === 'database' ? t('review.matchedDb', { name: item.matchedName ?? '' }) : t('review.aiValues')}
        </Txt>
        <Txt variant="label" color={c.semolaText}>
          {t('review.changeMatch')}
        </Txt>
      </Tap>
      <Tap onPress={onEditValues} scale={1} ripple={false} style={styles.itemSource} accessibilityLabel={t('entry.editValues', { unit: 'g' })}>
        <ProvenanceMark source="manual" width={14} />
        <Txt variant="label" color={c.semolaText}>
          {t('entry.editValues', { unit: 'g' })}
        </Txt>
      </Tap>
    </View>
  );
}

export function FoodReview({ session, recognition, initialItems }: { session: ScanSession; recognition: FoodRecognition; initialItems: ReviewItem[] }) {
  const { radius } = useTheme();
  const { t } = useT();
  const { energy } = useFormat();
  const [dishName, setDishName] = useState(recognition.food_name);
  const [items, setItems] = useState(initialItems);
  const [mode, setMode] = useState<'dish' | 'items'>(session.mode === 'single' || initialItems.length <= 1 ? 'items' : 'dish');
  const [meal, setMeal] = useState<MealType>(session.meal);
  const [saveAsFood, setSaveAsFood] = useState(false);
  const [picker, setPicker] = useState<{ index: number | null; query: string } | null>(null);
  const [valuesFor, setValuesFor] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const totals = useMemo(() => sumNutrients(items.map((i) => scaleNutrients(i.per100, i.grams, 100))), [items]);
  const totalWeight = items.reduce((a, i) => a + (i.grams || 0), 0);
  const e = energy(totals.energyKcal);

  if (recognition.kind === 'not_food' || items.length === 0 && initialItems.length === 0) {
    return (
      <View style={styles.pad}>
        <Image source={{ uri: session.photoUri }} style={[styles.photo, { borderRadius: radius.lg }]} resizeMode="cover" />
        <Notice tone="warning" text={t('review.notFood')} style={styles.mt} />
        <Button label={t('review.retake')} icon={RotateCcw} onPress={() => router.back()} style={styles.mt} />
      </View>
    );
  }

  const save = async () => {
    if (items.length === 0 || totalWeight <= 0) return;
    if (!(await askPastDayEdit(session.date))) return;
    setSaving(true);
    try {
      if (mode === 'dish') {
        const per100: NutrientValues = scaleNutrients(totals, 100, totalWeight);
        const sources: ValueSources = Object.fromEntries(Object.keys(per100).filter((k) => per100[k as keyof NutrientValues] != null).map((k) => [k, 'estimated']));
        await saveScannedFood({
          name: dishName.trim() || recognition.food_name,
          description: recognition.description,
          category: 'ready_meals',
          per100,
          sources,
          basis: '100g',
          ctx: { basis: '100g', servingAmount: roundTo(totalWeight, 0), servingLabel: dishName.trim() || recognition.food_name },
          amount: roundTo(totalWeight, 0),
          unit: 'g',
          date: session.date,
          meal,
          dataSource: 'estimated',
          isEstimated: true,
          confidence: recognition.confidence,
          saveAsFood,
          foodSource: 'ai',
          ingredientsText: items.map((i) => `${i.name} ${Math.round(i.grams)} g`).join(', '),
          photoUri: session.photoUri,
        });
      } else {
        const photo = await keepPhoto(session.photoUri);
        saveManyEntries(
          items
            .filter((i) => i.grams > 0)
            .map((i, idx) => ({
              date: session.date,
              mealType: meal,
              foodId: i.matchedFoodId,
              name: i.name,
              amount: Math.round(i.grams),
              unit: 'g' as const,
              per100: i.per100,
              basis: '100g' as const,
              portionContext: { basis: '100g' as const },
              dataSource: 'estimated' as const,
              valueSources: i.sources,
              isEstimated: true,
              confidence: i.confidence,
              photoUri: idx === 0 ? photo : null,
            })),
          session.date,
          meal,
        );
      }
    } catch (err) {
      toastError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.gutter}>
        <Image source={{ uri: session.photoUri }} style={[styles.photo, { borderRadius: radius.lg }]} resizeMode="cover" accessibilityIgnoresInvertColors />
        <Notice tone="warning" text={t('review.estimateNotice')} style={styles.mt} />
        <Field label={t('review.nameLabel')} value={dishName} onChangeText={setDishName} style={styles.mt} maxLength={120} />
        {recognition.description ? (
          <Txt variant="bodySmall" tone="ink2" style={styles.mt8}>
            {recognition.description}
          </Txt>
        ) : null}
      </View>

      <SectionTitle title={t('review.ingredients')} action={{ label: t('review.addIngredient'), onPress: () => setPicker({ index: null, query: '' }) }} />
      <View style={[styles.gutter, styles.items]}>
        {items.map((it, i) => (
          <ItemRow
            key={it.key}
            item={it}
            onChange={(next) => setItems((list) => list.map((x, j) => (j === i ? next : x)))}
            onRemove={() => setItems((list) => list.filter((_, j) => j !== i))}
            onRematch={() => setPicker({ index: i, query: it.name })}
            onEditValues={() => setValuesFor(i)}
          />
        ))}
        <Button label={t('review.addIngredient')} variant="outlined" icon={Plus} onPress={() => setPicker({ index: null, query: '' })} />
      </View>

      <SectionTitle title={t('review.perPortionTotal')} />
      <View style={styles.gutter}>
        <View style={styles.totalHead}>
          <MacroBand values={totals} width="60%" height={6} />
          <Txt variant="titleLarge" tabular>
            {e.value} <Txt variant="caption" tone="ink2">{e.unit}</Txt>
          </Txt>
        </View>
        <NutrientTable values={totals} defaultSource="estimated" header={`${Math.round(totalWeight)} g`} />
        <ProvenanceLegend sources={['estimated', ...(items.some((i) => i.origin === 'database') ? (['database'] as const) : [])]} style={styles.mt8} />
      </View>

      {session.mode === 'dish' && items.length > 1 ? (
        <View style={[styles.gutter, styles.mt]}>
          <Txt variant="label" tone="ink2" style={styles.mb6}>
            {t('review.logAs')}
          </Txt>
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: 'dish', label: t('review.logAsDish') },
              { value: 'items', label: t('review.logAsItems') },
            ]}
          />
        </View>
      ) : null}

      <SectionTitle title={t('review.meal')} />
      <MealPicker value={meal} onChange={setMeal} />
      {mode === 'dish' ? <ToggleRow label={t('review.saveAsFood')} help={t('review.saveAsFoodHelp')} value={saveAsFood} onChange={setSaveAsFood} /> : null}

      <View style={[styles.gutter, styles.cta]}>
        <Button label={t('review.addToDiary')} size="lg" onPress={save} loading={saving} disabled={items.length === 0 || totalWeight <= 0} />
      </View>

      <Sheet visible={valuesFor != null} onClose={() => setValuesFor(null)} title={valuesFor != null ? items[valuesFor]?.name : undefined} subtitle={t('review.nutrientsPer100', { unit: 'g' })} scroll>
        {valuesFor != null && items[valuesFor] ? (
          <View style={styles.sheetBody}>
            <NutrientTable
              values={items[valuesFor].per100}
              sources={items[valuesFor].sources}
              header={t('common.perHundredG')}
              editable
              onChange={(key, value) =>
                setItems((list) =>
                  list.map((x, j) => (j === valuesFor ? { ...x, per100: { ...x.per100, [key]: value }, sources: { ...x.sources, [key]: 'manual' } } : x)),
                )
              }
            />
            <Button label={t('common.done')} size="lg" onPress={() => setValuesFor(null)} />
          </View>
        ) : null}
      </Sheet>
      <FoodSearchSheet
        visible={picker != null}
        title={picker?.index == null ? t('review.addIngredient') : t('review.changeMatch')}
        initialQuery={picker?.query ?? ''}
        onClose={() => setPicker(null)}
        onPick={(food) => {
          const target = picker;
          setPicker(null);
          if (!target) return;
          if (target.index == null) {
            setItems((list) => [
              ...list,
              itemFromMatch({ key: `added-${Date.now()}`, name: food.name, grams: food.pieceWeight ?? food.servingSize ?? 100, aiPer100: {}, confidence: 1, cookingMethod: null, isCondiment: false }, food),
            ]);
          } else {
            setItems((list) =>
              list.map((x, j) =>
                j === target.index
                  ? itemFromMatch({ key: x.key, name: x.name, grams: x.grams, aiPer100: x.aiPer100, confidence: x.confidence, cookingMethod: x.cookingMethod, isCondiment: x.isCondiment }, food)
                  : x,
              ),
            );
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingBottom: 8 },
  pad: { padding: 20 },
  gutter: { paddingHorizontal: 20 },
  flex: { flex: 1 },
  photo: { width: '100%', height: 220 },
  mt: { marginTop: 12 },
  mt8: { marginTop: 8 },
  mb6: { marginBottom: 6 },
  items: { gap: 12 },
  item: { padding: 12, gap: 10 },
  itemHead: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  itemQty: { flexDirection: 'row' },
  itemMeta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemSource: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40 },
  totalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, gap: 12 },
  cta: { marginTop: 20 },
  sheetBody: { paddingHorizontal: 20, gap: 16 },
});
