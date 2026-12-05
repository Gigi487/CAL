import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { useFormat } from '@/hooks/useFormat';
import { useTheme } from '@/theme';
import { MEAL_TYPES, type MealEntry, type MealType, type MealWithEntries } from '@/types/domain';
import { Chip, ChipRow, ProvenanceMark, Tap, Txt } from '@/components/ui';
import { MacroBand, RAIL_GAP, RAIL_LABEL_WIDTH } from '@/components/nutrition/Summary';

/** Home: one compact row per meal — names, kcal, layered band; empty meals offer Add. */
/** The meal's own time, or the earliest time among its entries. */
export function mealTime(meal: MealWithEntries): string | null {
  if (meal.meal?.time) return meal.meal.time;
  const times = meal.entries.map((x) => x.time).filter((x): x is string => !!x).sort();
  return times[0] ?? null;
}

export function MealSummaryRow({ meal, date }: { meal: MealWithEntries; date: string }) {
  const { c, radius } = useTheme();
  const { t } = useT();
  const { energy, grams } = useFormat();
  const name = t(`meals.${meal.type}`);
  const goAdd = () => router.push({ pathname: '/add', params: { date, meal: meal.type } });
  if (meal.entries.length === 0) {
    return (
      <View style={[styles.mealRow, { borderBottomColor: c.lineSoft }]}>
        <View style={styles.flex}>
          <Txt variant="bodyStrong">{name}</Txt>
          <Txt variant="bodySmall" tone="ink3">
            {t('home.emptyMeal')}
          </Txt>
        </View>
        <Tap onPress={goAdd} haptic="light" hitSlop={{ top: 4, bottom: 4 }} style={[styles.addBtn, { borderColor: c.line, borderRadius: radius.pill }]} accessibilityLabel={t('diary.addToMeal', { meal: name })}>
          <Plus size={16} color={c.semolaText} strokeWidth={2.2} />
          <Txt variant="label" color={c.semolaText}>
            {t('common.add')}
          </Txt>
        </Tap>
      </View>
    );
  }
  const e = energy(meal.totals.energyKcal);
  const time = mealTime(meal);
  return (
    <Tap
      onPress={() => router.push({ pathname: '/meal/[date]/[type]', params: { date, type: meal.type } })}
      scale={1}
      style={[styles.mealRow, { borderBottomColor: c.lineSoft }]}
      accessibilityLabel={`${name}, ${e.value} ${e.unit}, ${meal.entries.map((x) => x.name).join(', ')}`}
    >
      <View style={styles.flex}>
        <View style={styles.mealTitle}>
          <Txt variant="bodyStrong">{name}</Txt>
          {time ? (
            <Txt variant="bodySmall" tone="ink3" tabular>
              {time}
            </Txt>
          ) : null}
        </View>
        <Txt variant="bodySmall" tone="ink2" numberOfLines={1}>
          {meal.entries.map((x) => x.name).join(', ')}
        </Txt>
        <View style={styles.bandRow}>
          <Txt variant="caption" tone="ink3" tabular numberOfLines={2} style={styles.bandFigures}>
            {`P ${grams(meal.totals.protein)} · C ${grams(meal.totals.carbs)} · G ${grams(meal.totals.fat)}`}
          </Txt>
          <View style={styles.flex}>
            <MacroBand values={meal.totals} width="100%" />
          </View>
        </View>
      </View>
      <View style={styles.kcal}>
        <Txt variant="title" tabular>
          {e.value}
        </Txt>
        <Txt variant="caption" tone="ink3">
          {e.unit}
        </Txt>
      </View>
    </Tap>
  );
}

/** Diary: a logged food with quantity, kcal and where its numbers come from. */
export function EntryRow({ entry, onPress, onLongPress }: { entry: MealEntry; onPress: () => void; onLongPress?: () => void }) {
  const { t } = useT();
  const { energy, quantity, grams } = useFormat();
  const e = energy(entry.nutrients.energyKcal);
  // ≈: an amount Cal estimated ("un po'", no quantity written); it stays marked in the diary.
  const amount = quantity(entry.amount, entry.unit, entry.portionContext.servingLabel);
  const qty = entry.dataSource === 'quick_add' ? t('sources.quick_add') : entry.isEstimated ? `≈ ${amount}` : amount;
  const spoken = entry.isEstimated && entry.dataSource !== 'quick_add' ? `${amount} ${t('common.estimated')}` : qty;
  return (
    <Tap onPress={onPress} onLongPress={onLongPress} scale={1} style={styles.entry} accessibilityLabel={`${entry.name}, ${spoken}, ${e.value} ${e.unit}, ${t(`sources.${entry.dataSource}`)}`} accessibilityHint={t('entry.title')}>
      <View style={styles.flex}>
        <Txt variant="body" numberOfLines={1}>
          {entry.name}
        </Txt>
        <View style={styles.entryMeta}>
          <ProvenanceMark source={entry.dataSource} width={14} />
          <Txt variant="bodySmall" tone="ink2" numberOfLines={1} tabular style={styles.flexShrink}>
            {[qty, entry.brand, `P ${grams(entry.nutrients.protein)} C ${grams(entry.nutrients.carbs)} G ${grams(entry.nutrients.fat)}`].filter(Boolean).join(' · ')}
          </Txt>
        </View>
      </View>
      <Txt variant="bodyStrong" tabular>
        {e.value}
      </Txt>
    </Tap>
  );
}

export function MealPicker({ value, onChange, inset = 20 }: { value: MealType; onChange: (m: MealType) => void; inset?: number }) {
  const { t } = useT();
  return (
    <ChipRow style={{ paddingHorizontal: inset }}>
      {MEAL_TYPES.map((m) => (
        <Chip key={m} label={t(`meals.${m}`)} selected={value === m} onPress={() => onChange(m)} />
      ))}
    </ChipRow>
  );
}

/** Suggests the meal from the time of day. */
export function mealForNow(date = new Date()): MealType {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h < 10.5) return 'breakfast';
  if (h < 12) return 'morning_snack';
  if (h < 15) return 'lunch';
  if (h < 18.5) return 'afternoon_snack';
  if (h < 21.5) return 'dinner';
  return 'evening_snack';
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  mealRow: { flexDirection: 'row', alignItems: 'center', minHeight: 72, paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, gap: 12 },
  mealTitle: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  // Figures in the label column, band from the shared rail (same x as the Home macro bars).
  bandRow: { flexDirection: 'row', alignItems: 'center', gap: RAIL_GAP, marginTop: 8 },
  bandFigures: { width: RAIL_LABEL_WIDTH },
  kcal: { alignItems: 'flex-end', minWidth: 56 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 14, borderWidth: 1, overflow: 'hidden' },
  entry: { flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingHorizontal: 20, paddingVertical: 8, gap: 12 },
  entryMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
});
