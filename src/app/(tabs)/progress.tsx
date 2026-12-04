import { router } from 'expo-router';
import { ChartColumn, ChevronLeft, ChevronRight, Equal, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { repos } from '@/database/client';
import { useSummaries, useWeights } from '@/hooks/useData';
import { useDbQuery } from '@/hooks/useDbQuery';
import { useFormat } from '@/hooks/useFormat';
import { useT } from '@/i18n';
import { suggestGoals } from '@/services/nutrition/goals';
import { bucketize, energyBalance, movingAverage, periodFor, periodStats, weightTrend, type Metric, type PeriodRange } from '@/services/stats';
import { useSettings } from '@/stores/app';
import { useTheme } from '@/theme';
import { addDays, fromDateKey, todayKey } from '@/utils/date';
import { Button, Chip, ChipRow, EmptyState, IconButton, Notice, Screen, SectionTitle, Tap, Txt } from '@/components/ui';
import { ShelfChart, SplitBar, type ShelfColumn, type ShelfTick } from '@/components/charts/Charts';

const RANGES: PeriodRange[] = ['week', 30, 90, 180, 365];
const METRICS: Metric[] = ['energyKcal', 'protein', 'carbs', 'fat', 'fiber', 'waterMl'];

/** One ruled row of the period table: what it is on the left, the figure on the right. */
function StatRow({ label, value, help, emphasis, icon: Icon }: { label: string; value: string; help?: string; emphasis?: boolean; icon?: LucideIcon }) {
  const { c } = useTheme();
  const figure = (
    <Txt variant={emphasis ? 'titleLarge' : 'title'} tabular numberOfLines={1} style={styles.statValue}>
      {value}
    </Txt>
  );
  return (
    <View style={[styles.statRow, { borderBottomColor: c.line }]} accessible accessibilityLabel={`${label}: ${value}${help ? `, ${help}` : ''}`}>
      <View style={styles.flex}>
        <Txt variant={emphasis ? 'bodyStrong' : 'body'}>{label}</Txt>
        {help ? (
          <Txt variant={emphasis ? 'bodySmall' : 'caption'} tone={emphasis ? 'ink2' : 'ink3'}>
            {help}
          </Txt>
        ) : null}
      </View>
      {Icon ? (
        <View style={styles.statFigure}>
          <Icon size={20} color={c.ink2} strokeWidth={2} />
          {figure}
        </View>
      ) : (
        figure
      )}
    </View>
  );
}

export default function ProgressScreen() {
  const { c } = useTheme();
  const { t } = useT();
  const { num, shortDate, bodyWeight, periodLabel, locale } = useFormat();
  const settings = useSettings();
  const [range, setRange] = useState<PeriodRange>('week');
  /** Whole periods back from the current one (0 = the period holding today). */
  const [offset, setOffset] = useState(0);
  const [metric, setMetric] = useState<Metric>('energyKcal');
  const today = todayKey();
  const { start, end, prevStart, prevEnd, dataEnd } = periodFor(range, offset, today);
  const summaries = useSummaries(prevStart, end);
  const goalHistory = useDbQuery(() => repos.profile.goalHistory(), [], ['goals']);
  const maintenanceHistory = useDbQuery(() => repos.profile.maintenanceHistory(), [], ['goals']);
  const goalsNow = useDbQuery(() => repos.profile.goalsFor(dataEnd), [dataEnd], ['goals']);
  const firstDate = useDbQuery(() => repos.summaries.firstLoggedDate(), [], ['summaries']);
  const weights = useWeights();

  const current = useMemo(() => summaries.filter((s) => s.date >= start), [summaries, start]);
  const previous = useMemo(() => summaries.filter((s) => s.date < start), [summaries, start]);
  // Days still to come in the current week are not part of any statistic.
  const stats = useMemo(() => periodStats(current, start, dataEnd, goalHistory), [current, start, dataEnd, goalHistory]);
  const prevStats = useMemo(() => periodStats(previous, prevStart, prevEnd, goalHistory), [previous, prevStart, prevEnd, goalHistory]);
  const last7 = useMemo(
    () => periodStats(summaries.filter((s) => s.date >= addDays(dataEnd, -6) && s.date <= dataEnd), addDays(dataEnd, -6), dataEnd, goalHistory),
    [summaries, dataEnd, goalHistory],
  );
  const buckets = useMemo(() => bucketize(current, start, end), [current, start, end]);
  const estimate = useMemo(() => {
    const s = suggestGoals(settings.goalProfile);
    return s ? { calories: s.goals.calories, maintenanceKcal: s.maintenanceKcal } : null;
  }, [settings.goalProfile]);
  const balance = useMemo(() => energyBalance(current, start, end, maintenanceHistory, estimate, today), [current, start, end, maintenanceHistory, estimate, today]);

  const target: Record<Metric, number> = {
    energyKcal: goalsNow.calories,
    protein: goalsNow.protein,
    carbs: goalsNow.carbs,
    fat: goalsNow.fat,
    fiber: goalsNow.fiber,
    waterMl: goalsNow.waterMl,
  };
  const color: Record<Metric, string> = { energyKcal: c.semola, protein: c.bresaola, carbs: c.semola, fat: c.olio, fiber: c.ink3, waterMl: c.acqua };
  const unit = metric === 'energyKcal' ? 'kcal' : metric === 'waterMl' ? 'ml' : 'g';
  const fmt = (v: number) => `${num(v, unit === 'g' && v < 10 ? 1 : 0)} ${unit}`;

  const weekday = (d: string) => fromDateKey(d).toLocaleDateString(locale, { weekday: 'short' }).replace('.', '');
  const month = (d: string) => fromDateKey(d).toLocaleDateString(locale, { month: 'short' }).replace('.', '');
  const dayName = (d: string) => fromDateKey(d).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' });
  const daily = buckets.every((b) => b.start === b.end);

  const columns: ShelfColumn[] = buckets.map((b, i) => {
    const isToday = b.start <= today && today <= b.end;
    const dayNum = String(fromDateKey(b.start).getDate());
    let tick: ShelfTick | null = null;
    if (range === 'week') {
      // Every day of the week: weekday over date, "oggi" in place of today's weekday.
      tick = { primary: isToday ? t('progress.todayTick') : weekday(b.start), secondary: dayNum };
    } else if (daily) {
      // Every fifth day counted back from the last, the month where it changes, today always.
      const fromEnd = buckets.length - 1 - i;
      if (isToday) tick = { primary: dayNum, secondary: t('progress.todayTick') };
      else if (fromEnd % 5 === 0) tick = { primary: dayNum, secondary: month(b.start), group: b.start.slice(0, 7) };
    } else {
      // Weekly columns: the first week of each month, the year where it changes.
      const prev = buckets[i - 1];
      if (!prev || prev.start.slice(0, 7) !== b.start.slice(0, 7)) tick = { primary: month(b.start), secondary: b.start.slice(0, 4), group: b.start.slice(0, 4) };
    }
    const value = b.values[metric];
    return {
      key: b.key,
      label: daily ? (isToday ? `${t('common.today')}, ${dayName(b.start)}` : dayName(b.start)) : `${shortDate(b.start)} – ${shortDate(b.end)}`,
      empty: metric === 'waterMl' ? value === 0 : b.logged === 0,
      segments:
        metric === 'energyKcal'
          ? [
              { value: b.protein, color: c.bresaola },
              { value: b.carbs, color: c.semola },
              { value: b.fat, color: c.olio },
            ]
          : [{ value, color: color[metric] }],
      detail: daily ? fmt(value) : t('progress.weekAverage', { value: fmt(value) }),
      tick,
      today: isToday,
      future: b.start > today,
    };
  });

  const delta = stats.loggedDays && prevStats.loggedDays ? stats.average.energyKcal - prevStats.average.energyKcal : null;
  const trend = weightTrend(weights);
  const latestWeight = weights[weights.length - 1];
  const avg = movingAverage(weights);

  const periodTitle = periodLabel(start, end);
  const periodNote =
    range === 'week'
      ? offset === 0
        ? t('progress.period.thisWeek')
        : offset === 1
          ? t('progress.period.lastWeek')
          : t('progress.period.weeksAgo', { count: offset })
      : offset === 0
        ? t('progress.period.current')
        : offset === 1
          ? t('progress.period.previous')
          : t('progress.period.periodsAgo', { count: offset });
  const canGoBack = firstDate != null && firstDate < start;

  const kcal = (v: number) => `${num(v)} kcal`;
  const signedKcal = (v: number) => `${v < 0 ? '−' : v > 0 ? '+' : ''}${num(Math.abs(v))} kcal`;
  const perDay =
    balance && balance.days > 0
      ? balance.dailyMaintenance != null && balance.basis !== 'mixed'
        ? t(balance.basis === 'profile' ? 'progress.balance.perDayProfile' : 'progress.balance.perDayGoal', { value: num(balance.dailyMaintenance) })
        : t('progress.balance.perDayMixed', { value: num(balance.maintenanceKcal / balance.days) })
      : undefined;
  const result =
    balance && balance.days > 0
      ? balance.balanceKcal < 0
        ? { icon: TrendingDown, help: `${t('progress.balance.deficit')}: ${t('progress.balance.deficitHelp', { value: num(-balance.balanceKcal) })}` }
        : balance.balanceKcal > 0
          ? { icon: TrendingUp, help: `${t('progress.balance.surplus')}: ${t('progress.balance.surplusHelp', { value: num(balance.balanceKcal) })}` }
          : { icon: Equal, help: `${t('progress.balance.even')}: ${t('progress.balance.evenHelp')}` }
      : null;
  const balanceNote = balance
    ? [balance.days === 1 ? t('progress.balance.basisOne') : balance.days > 1 ? t('progress.balance.basis', { count: balance.days }) : t('progress.balance.none'), balance.todayExcluded ? t('progress.balance.todayExcluded') : null]
        .filter(Boolean)
        .join(' ')
    : '';

  return (
    <Screen contentContainerStyle={styles.content} header={<View style={styles.header}><Txt variant="headline">{t('progress.title')}</Txt></View>}>
      <ChipRow>
        {RANGES.map((r) => (
          <Chip
            key={r}
            label={t(`progress.ranges.${r}`)}
            selected={range === r}
            onPress={() => {
              setRange(r);
              setOffset(0);
            }}
          />
        ))}
      </ChipRow>

      <View style={styles.period}>
        <IconButton icon={ChevronLeft} label={t('progress.previousPeriod')} onPress={() => setOffset((o) => o + 1)} disabled={!canGoBack} />
        <View style={styles.periodText} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${periodTitle}. ${periodNote}`}>
          <Txt variant="title" tabular numberOfLines={2}>
            {periodTitle}
          </Txt>
          <Txt variant="bodySmall" tone="ink2" numberOfLines={1}>
            {periodNote}
          </Txt>
        </View>
        <IconButton icon={ChevronRight} label={t('progress.nextPeriod')} onPress={() => setOffset((o) => Math.max(0, o - 1))} disabled={offset === 0} />
        {offset > 0 ? <Button label={t('common.today')} variant="text" onPress={() => setOffset(0)} accessibilityHint={t('progress.backToCurrent')} /> : null}
      </View>

      <ChipRow>
        {METRICS.map((m) => (
          <Chip key={m} label={t(`progress.metric.${m}`)} selected={metric === m} onPress={() => setMetric(m)} dotColor={color[m]} />
        ))}
      </ChipRow>

      {stats.loggedDays === 0 && metric !== 'waterMl' ? (
        <EmptyState icon={ChartColumn} title={t('progress.noData')} body={t('progress.noDataBody')} />
      ) : (
        <View style={styles.chart}>
          <ShelfChart
            columns={columns}
            target={target[metric]}
            targetLabel={`${t('progress.target')} ${fmt(target[metric])}`}
            format={(v) => num(v >= 1000 ? Math.round(v / 100) / 10 : v, v >= 1000 ? 1 : 0) + (v >= 1000 ? 'k' : '')}
          />
        </View>
      )}

      <View style={[styles.stats, { borderTopColor: c.line }]}>
        <StatRow label={t('progress.average')} value={fmt(stats.average[metric])} help={t(`progress.metric.${metric}`)} />
        <StatRow label={t('progress.consistency')} value={`${stats.loggedDays}/${stats.days}`} help={t('progress.consistencyValue', { logged: stats.loggedDays, total: stats.days })} />
        <StatRow label={t('progress.goalDays')} value={`${stats.goalDays}`} help={t('progress.goalDaysHelp')} />
        <StatRow label={t('progress.weeklyAverage')} value={`${num(last7.average.energyKcal)} kcal`} help={`${t('progress.loggedDays')}: ${last7.loggedDays}`} />
        <StatRow
          label={t('progress.comparison')}
          value={delta == null ? '–' : t('progress.comparisonValue', { delta: `${delta > 0 ? '+' : ''}${num(delta)}` })}
          help={delta == null ? t('progress.noComparison') : undefined}
        />
      </View>

      <SectionTitle title={t('progress.balance.title')} />
      {balance == null ? (
        <View style={styles.gutter}>
          <Notice tone="info" text={t('progress.balance.noGoals')} action={{ label: t('progress.balance.setGoals'), onPress: () => router.push('/goals') }} />
        </View>
      ) : (
        <>
          {balance.days > 0 && result ? (
            <View style={[styles.table, { borderTopColor: c.line }]}>
              <StatRow label={t('progress.balance.deficitDays')} value={t('progress.balance.daysValue', { count: balance.deficitDays, percent: balance.share.deficit })} />
              <StatRow label={t('progress.balance.surplusDays')} value={t('progress.balance.daysValue', { count: balance.surplusDays, percent: balance.share.surplus })} />
              {balance.evenDays > 0 ? <StatRow label={t('progress.balance.evenDays')} value={t('progress.balance.daysValue', { count: balance.evenDays, percent: balance.share.even })} /> : null}
              <StatRow label={t('progress.balance.consumed')} value={kcal(balance.consumedKcal)} />
              <StatRow label={t('progress.balance.maintenance')} value={kcal(balance.maintenanceKcal)} help={perDay} />
              <StatRow label={t('progress.balance.total')} value={signedKcal(balance.balanceKcal)} help={result.help} icon={result.icon} emphasis />
            </View>
          ) : null}
          <Txt variant="caption" tone="ink3" style={[styles.gutter, balance.days > 0 ? styles.mt8 : null]}>
            {balanceNote}
          </Txt>
        </>
      )}

      {stats.loggedDays > 0 ? (
        <>
          <SectionTitle title={t('progress.macroDistribution')} />
          <View style={styles.gutter}>
            <SplitBar
              parts={[
                { label: t('nutrients.protein'), value: stats.macroShare.protein, color: c.bresaola },
                { label: t('nutrients.carbs'), value: stats.macroShare.carbs, color: c.semola },
                { label: t('nutrients.fat'), value: stats.macroShare.fat, color: c.olio },
              ]}
            />
            <Txt variant="caption" tone="ink3" style={styles.mt8}>
              {t('progress.macroDistributionHelp')}
            </Txt>
          </View>
        </>
      ) : null}

      <SectionTitle title={t('progress.weight')} />
      <Tap onPress={() => router.push('/weight')} scale={1} style={[styles.weight, { backgroundColor: c.surface1 }]} accessibilityLabel={t('progress.weight')}>
        <View style={styles.flex}>
          <Txt variant="title" tabular>
            {latestWeight ? bodyWeight(avg[avg.length - 1]?.value ?? latestWeight.weightKg) : t('weight.empty')}
          </Txt>
          <Txt variant="bodySmall" tone="ink2">
            {trend ? (trend.direction === 'flat' ? t('weight.trendFlat') : trend.direction === 'down' ? t('weight.trendDown') : t('weight.trendUp')) : latestWeight ? t('weight.paceSoon') : t('weight.emptyBody')}
          </Txt>
        </View>
        <ChevronRight size={20} color={c.ink3} />
      </Tap>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 24 },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 4 },
  gutter: { paddingHorizontal: 20 },
  flex: { flex: 1 },
  // Icon buttons sit 8 dp in so their 24 dp glyphs line up with the 20 dp gutter.
  period: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingHorizontal: 8, marginTop: 4 },
  periodText: { flex: 1, paddingHorizontal: 4, paddingVertical: 6 },
  chart: { paddingHorizontal: 16, paddingTop: 8 },
  stats: { marginHorizontal: 20, marginTop: 16, borderTopWidth: StyleSheet.hairlineWidth },
  table: { marginHorizontal: 20, borderTopWidth: StyleSheet.hairlineWidth },
  statRow: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingVertical: 10, gap: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  statValue: { textAlign: 'right' },
  statFigure: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mt8: { marginTop: 8 },
  weight: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, borderRadius: 16, padding: 16, gap: 12, overflow: 'hidden' },
});
