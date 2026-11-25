import { router } from 'expo-router';
import { ChartColumn, ChevronRight } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { repos } from '@/database/client';
import { useSummaries, useWeights } from '@/hooks/useData';
import { useDbQuery } from '@/hooks/useDbQuery';
import { useFormat } from '@/hooks/useFormat';
import { useT } from '@/i18n';
import { bucketize, movingAverage, periodStats, weightTrend, type Metric } from '@/services/stats';
import { useTheme } from '@/theme';
import { addDays, todayKey } from '@/utils/date';
import { Chip, ChipRow, EmptyState, Screen, SectionTitle, Tap, Txt } from '@/components/ui';
import { ShelfChart, SplitBar, type ShelfColumn } from '@/components/charts/Charts';

const RANGES = [7, 30, 90, 180, 365] as const;
const METRICS: Metric[] = ['energyKcal', 'protein', 'carbs', 'fat', 'fiber', 'waterMl'];

/** One ruled row of the period table: what it is on the left, the figure on the right. */
function StatRow({ label, value, help }: { label: string; value: string; help?: string }) {
  const { c } = useTheme();
  return (
    <View style={[styles.statRow, { borderBottomColor: c.line }]} accessible accessibilityLabel={`${label}: ${value}${help ? `, ${help}` : ''}`}>
      <View style={styles.flex}>
        <Txt variant="body">{label}</Txt>
        {help ? (
          <Txt variant="caption" tone="ink3">
            {help}
          </Txt>
        ) : null}
      </View>
      <Txt variant="title" tabular numberOfLines={1} style={styles.statValue}>
        {value}
      </Txt>
    </View>
  );
}

export default function ProgressScreen() {
  const { c } = useTheme();
  const { t } = useT();
  const { num, shortDate, bodyWeight } = useFormat();
  const [range, setRange] = useState<(typeof RANGES)[number]>(7);
  const [metric, setMetric] = useState<Metric>('energyKcal');
  const end = todayKey();
  const start = addDays(end, -(range - 1));
  const prevEnd = addDays(start, -1);
  const prevStart = addDays(prevEnd, -(range - 1));
  const summaries = useSummaries(prevStart, end);
  const goalHistory = useDbQuery(() => repos.profile.goalHistory(), [], ['goals']);
  const goalsNow = useDbQuery(() => repos.profile.goalsFor(end), [end], ['goals']);
  const weights = useWeights();

  const current = useMemo(() => summaries.filter((s) => s.date >= start), [summaries, start]);
  const previous = useMemo(() => summaries.filter((s) => s.date < start), [summaries, start]);
  const stats = useMemo(() => periodStats(current, start, end, goalHistory), [current, start, end, goalHistory]);
  const prevStats = useMemo(() => periodStats(previous, prevStart, prevEnd, goalHistory), [previous, prevStart, prevEnd, goalHistory]);
  const last7 = useMemo(() => periodStats(summaries.filter((s) => s.date >= addDays(end, -6)), addDays(end, -6), end, goalHistory), [summaries, end, goalHistory]);
  const buckets = useMemo(() => bucketize(current, start, end), [current, start, end]);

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

  const columns: ShelfColumn[] = buckets.map((b) => {
    const weekly = b.start !== b.end;
    const label = weekly ? shortDate(b.start) : range <= 7 ? shortDate(b.start).split(' ')[0] : shortDate(b.start);
    const value = b.values[metric];
    return {
      key: b.key,
      label,
      empty: metric === 'waterMl' ? value === 0 : b.logged === 0,
      segments:
        metric === 'energyKcal'
          ? [
              { value: b.protein, color: c.bresaola },
              { value: b.carbs, color: c.semola },
              { value: b.fat, color: c.olio },
            ]
          : [{ value, color: color[metric] }],
      detail: `${weekly ? `${shortDate(b.start)}–${shortDate(b.end)} · ` : ''}${fmt(value)}`,
    };
  });

  const delta = stats.loggedDays && prevStats.loggedDays ? stats.average.energyKcal - prevStats.average.energyKcal : null;
  const trend = weightTrend(weights);
  const latestWeight = weights[weights.length - 1];
  const avg = movingAverage(weights);

  return (
    <Screen contentContainerStyle={styles.content} header={<View style={styles.header}><Txt variant="headline">{t('progress.title')}</Txt></View>}>
      <ChipRow>
        {RANGES.map((r) => (
          <Chip key={r} label={t(`progress.ranges.${r}`)} selected={range === r} onPress={() => setRange(r)} />
        ))}
      </ChipRow>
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
            {trend ? (trend.direction === 'flat' ? t('weight.trendFlat') : trend.direction === 'down' ? t('weight.trendDown') : t('weight.trendUp')) : t('weight.emptyBody')}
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
  chart: { paddingHorizontal: 16, paddingTop: 8 },
  stats: { marginHorizontal: 20, marginTop: 16, borderTopWidth: StyleSheet.hairlineWidth },
  statRow: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingVertical: 10, gap: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  statValue: { textAlign: 'right' },
  mt8: { marginTop: 8 },
  weight: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, borderRadius: 16, padding: 16, gap: 12, overflow: 'hidden' },
});
