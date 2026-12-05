import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { repos } from '@/database/client';
import { useDay, useGoals, useSummaries, useWaterTotal } from '@/hooks/useData';
import { useDbQuery } from '@/hooks/useDbQuery';
import { useFormat } from '@/hooks/useFormat';
import { useInsightText } from '@/hooks/useInsightText';
import { useT } from '@/i18n';
import { computeInsights, computeMealInsights, computePeriodInsights } from '@/services/insights';
import { periodStats } from '@/services/stats';
import { addDays, isValidDateKey, todayKey } from '@/utils/date';
import { Card, ListRow, Screen, SectionTitle, TopBar, Txt } from '@/components/ui';

/** Lines whose only job is to summarise; on the list of meals a more specific one reads better. */
const SUMMARY_KINDS = new Set(['meal_share', 'meal_split']);

/**
 * Osservazioni: what the numbers in the diary say about a day (today unless `date` is
 * given), its meals and the seven days before. Fixed rules (services/insights.ts),
 * worked out on the phone.
 */
export default function InsightsScreen() {
  const { t } = useT();
  const { energy, dayLabel, shortDate } = useFormat();
  const dayText = useInsightText('insights');
  const mealText = useInsightText('mealInsights');
  const periodText = useInsightText('periodInsights');

  const params = useLocalSearchParams<{ date?: string }>();
  const today = todayKey();
  const date = params.date && isValidDateKey(params.date) ? params.date : today;
  const isToday = date === today;
  const day = useDay(date);
  const goals = useGoals(date);
  const waterMl = useWaterTotal(date);
  // Seven complete days: today is still in progress and would pull every average down.
  const weekEnd = isToday ? addDays(today, -1) : date;
  const weekStart = addDays(weekEnd, -6);
  const summaries = useSummaries(weekStart, weekEnd);
  const goalHistory = useDbQuery(() => repos.profile.goalHistory(), [], ['goals']);

  const todayLines = useMemo(
    () => computeInsights({ isToday, hour: new Date().getHours(), meals: day.meals, totals: day.totals, goals, waterMl }).filter((i) => i.kind !== 'start_day'),
    [day, goals, waterMl, isToday],
  );
  const meals = useMemo(
    () =>
      day.meals
        .filter((m) => m.entries.length > 0)
        .map((m) => {
          const lines = computeMealInsights({ meal: m, goals });
          return { meal: m, line: lines.find((l) => !SUMMARY_KINDS.has(l.kind)) ?? lines[0] ?? null };
        }),
    [day, goals],
  );
  const weekLines = useMemo(() => computePeriodInsights(periodStats(summaries, weekStart, weekEnd, goalHistory), goals), [summaries, weekStart, weekEnd, goalHistory, goals]);

  return (
    <Screen header={<TopBar title={t('observations.title')} subtitle={t('observations.subtitle')} />}>
      <SectionTitle title={dayLabel(date)} />
      <View style={styles.gutter}>
        <Card tone={2} style={styles.card}>
          {todayLines.length > 0 ? (
            todayLines.map((i) => (
              <Txt key={i.kind} variant="bodySmall" tone={i.tone === 'positive' ? 'ink' : 'ink2'}>
                {`• ${dayText(i)}`}
              </Txt>
            ))
          ) : (
            <Txt variant="bodySmall" tone="ink2">
              {t('observations.nothing')}
            </Txt>
          )}
        </Card>
      </View>

      <SectionTitle title={t('observations.meals')} />
      {meals.length === 0 ? (
        <Txt variant="bodySmall" tone="ink2" style={styles.gutter}>
          {t(isToday ? 'observations.noMeals' : 'observations.noMealsDay')}
        </Txt>
      ) : (
        meals.map(({ meal, line }) => {
          const e = energy(meal.totals.energyKcal);
          return (
            <ListRow
              key={meal.type}
              title={t(`meals.${meal.type}`)}
              subtitle={line ? mealText(line) : undefined}
              value={`${e.value} ${e.unit}`}
              chevron
              onPress={() => router.push({ pathname: '/meal/[date]/[type]', params: { date, type: meal.type } })}
            />
          );
        })
      )}

      <SectionTitle title={isToday ? t('observations.week') : t('observations.weekUntil', { day: shortDate(date) })} />
      <View style={styles.gutter}>
        <Card tone={2} style={styles.card}>
          {weekLines.map((i) => (
            <Txt key={i.kind} variant="bodySmall" tone={i.tone === 'positive' ? 'ink' : 'ink2'}>
              {`• ${periodText(i)}`}
            </Txt>
          ))}
        </Card>
        {isToday ? (
          <Txt variant="caption" tone="ink3" style={styles.caption}>
            {t('observations.weekNote')}
          </Txt>
        ) : null}
      </View>

      <Txt variant="caption" tone="ink3" style={styles.note}>
        {t('observations.note')}
      </Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  gutter: { paddingHorizontal: 20 },
  card: { gap: 8 },
  caption: { marginTop: 8 },
  note: { paddingHorizontal: 20, marginTop: 24 },
});
