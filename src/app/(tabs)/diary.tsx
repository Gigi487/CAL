import { router } from 'expo-router';
import { CalendarDays, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { repos } from '@/database/client';
import { useDay, useGoals, useWaterTotal } from '@/hooks/useData';
import { useFormat } from '@/hooks/useFormat';
import { useT } from '@/i18n';
import { goalProgress, macroEnergyKcal } from '@/services/nutrition/calc';
import { useAppStore } from '@/stores/app';
import { confirmPastDayEdit } from '@/stores/past-day';
import { toast, toastError } from '@/stores/toast';
import { useTheme } from '@/theme';
import type { MealEntry, MealWithEntries } from '@/types/domain';
import { Button, Divider, EmptyState, IconButton, Screen, Tap, Txt } from '@/components/ui';
import { DayJar } from '@/components/nutrition/DayJar';
import { CalendarSheet, DayNavigator } from '@/components/meals/DayNavigator';
import { EntryRow, mealTime } from '@/components/meals/MealParts';
import { EntryActionsSheet } from '@/components/meals/EntryActions';
import { ProvenanceLegend } from '@/components/nutrition/NutrientTable';

function Figure({ label, value, goal, unit, color }: { label: string; value: number; goal: number; unit: string; color: string }) {
  const { grams, num } = useFormat();
  const p = goalProgress(value, goal);
  return (
    <View style={styles.figure} accessible accessibilityLabel={`${label} ${num(value)} / ${num(goal)} ${unit}`}>
      <View style={styles.figureLabel}>
        <View style={[styles.swatch, { backgroundColor: color }]} />
        <Txt variant="caption" tone="ink2" numberOfLines={1}>
          {label}
        </Txt>
      </View>
      <Txt variant="bodyStrong" tabular numberOfLines={1}>
        {unit === 'g' ? grams(value) : num(value)}
        <Txt variant="caption" tone="ink3">{` / ${num(goal)} ${unit}`}</Txt>
      </Txt>
      <Txt variant="caption" tone="ink3" tabular>
        {p.percent}%
      </Txt>
    </View>
  );
}

function MealBlock({ meal, date, onEntryLongPress }: { meal: MealWithEntries; date: string; onEntryLongPress: (e: MealEntry) => void }) {
  const { c } = useTheme();
  const { t } = useT();
  const { energy } = useFormat();
  const name = t(`meals.${meal.type}`);
  const e = energy(meal.totals.energyKcal);
  const time = mealTime(meal);
  return (
    <View style={styles.meal}>
      <View style={styles.mealHead}>
        <Tap
          onPress={() => router.push({ pathname: '/meal/[date]/[type]', params: { date, type: meal.type } })}
          scale={1}
          ripple={false}
          style={styles.mealTitle}
          accessibilityLabel={`${name}${meal.entries.length ? `, ${e.value} ${e.unit}` : ''}`}
        >
          <Txt variant="title">{name}</Txt>
          {time ? (
            <Txt variant="bodySmall" tone="ink3" tabular>
              {time}
            </Txt>
          ) : null}
          <View style={styles.flex} />
          {meal.entries.length ? (
            <Txt variant="bodyStrong" tabular>
              {e.value} <Txt variant="caption" tone="ink3">{e.unit}</Txt>
            </Txt>
          ) : null}
        </Tap>
        <IconButton icon={Plus} label={t('diary.addToMeal', { meal: name })} color={c.semolaText} onPress={() => router.push({ pathname: '/add', params: { date, meal: meal.type } })} />
      </View>
      {meal.entries.map((entry) => (
        <EntryRow
          key={entry.id}
          entry={entry}
          onPress={() => router.push({ pathname: '/entry/[id]', params: { id: entry.id } })}
          onLongPress={() => onEntryLongPress(entry)}
        />
      ))}
      <Divider inset={20} />
    </View>
  );
}

export default function DiaryScreen() {
  const { c } = useTheme();
  const { t } = useT();
  const { shortDate } = useFormat();
  const date = useAppStore((s) => s.selectedDate);
  const setDate = useAppStore((s) => s.setDate);
  const day = useDay(date);
  const goals = useGoals(date);
  const water = useWaterTotal(date);
  const [actionEntry, setActionEntry] = useState<MealEntry | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const kcal = macroEnergyKcal(day.totals);

  const copyFrom = (source: string) => {
    setCopyOpen(false);
    if (source === date) return;
    confirmPastDayEdit(date, () => {
      try {
        const ids = repos.diary.copyDay(source, date);
        toast(t('diary.copied', { count: ids.length }), { label: t('common.undo'), onPress: () => ids.forEach((id) => repos.diary.deleteEntry(id)) });
      } catch (e) {
        toastError(e);
      }
    });
  };

  const meals = day.meals.filter((m) => m.type !== 'other' || m.entries.length > 0);

  return (
    <Screen contentContainerStyle={styles.content} header={<DayNavigator date={date} onChange={setDate} />}>
      <View style={[styles.totals, { backgroundColor: c.surface1 }]}>
        <DayJar compact width={52} height={112} proteinKcal={kcal.protein} carbsKcal={kcal.carbs} fatKcal={kcal.fat} targetKcal={goals.calories} />
        <View style={styles.figures}>
          <Figure label={t('nutrients.kcal')} value={day.totals.energyKcal ?? 0} goal={goals.calories} unit="kcal" color={c.ink} />
          <Figure label={t('nutrients.protein')} value={day.totals.protein ?? 0} goal={goals.protein} unit="g" color={c.bresaola} />
          <Figure label={t('nutrients.carbs')} value={day.totals.carbs ?? 0} goal={goals.carbs} unit="g" color={c.semola} />
          <Figure label={t('nutrients.fat')} value={day.totals.fat ?? 0} goal={goals.fat} unit="g" color={c.olio} />
          <Figure label={t('nutrients.fiber')} value={day.totals.fiber ?? 0} goal={goals.fiber} unit="g" color={c.ink3} />
          <Figure label={t('nutrients.water')} value={water} goal={goals.waterMl} unit="ml" color={c.acqua} />
        </View>
      </View>

      {day.entryCount === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title={t('diary.emptyDay')}
          body={t('diary.emptyDayBody')}
          action={{ label: t('diary.copyDay'), onPress: () => setCopyOpen(true) }}
        />
      ) : null}

      {meals.map((m) => (
        <MealBlock key={m.type} meal={m} date={date} onEntryLongPress={setActionEntry} />
      ))}

      {/* Key for the line marks in front of each entry, only for the sources used today. */}
      <ProvenanceLegend sources={day.meals.flatMap((m) => m.entries.map((e) => e.dataSource))} style={styles.legend} />

      {day.entryCount > 0 ? (
        <Button label={t('diary.copyDay')} variant="text" icon={CalendarDays} onPress={() => setCopyOpen(true)} style={styles.copyBtn} />
      ) : null}

      <EntryActionsSheet entry={actionEntry} onClose={() => setActionEntry(null)} />
      <CalendarSheet visible={copyOpen} date={date} title={`${t('diary.pickDayToCopy')} → ${shortDate(date)}`} onClose={() => setCopyOpen(false)} onPick={copyFrom} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 24 },
  flex: { flex: 1 },
  totals: { flexDirection: 'row', marginHorizontal: 20, borderRadius: 16, padding: 14, gap: 14, alignItems: 'center' },
  figures: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  figure: { width: '50%', gap: 1, paddingRight: 6 },
  figureLabel: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 8, height: 8, borderRadius: 2 },
  meal: { marginTop: 8 },
  mealHead: { flexDirection: 'row', alignItems: 'center', paddingRight: 8 },
  mealTitle: { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: 8, paddingLeft: 20, minHeight: 48, paddingVertical: 12 },
  copyBtn: { alignSelf: 'center', marginTop: 12 },
  legend: { marginHorizontal: 20, marginTop: 16 },
});
