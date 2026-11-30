import { useLocalSearchParams } from 'expo-router';
import { Plus, Scale } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { repos } from '@/database/client';
import { useWeights } from '@/hooks/useData';
import { useFormat } from '@/hooks/useFormat';
import { useT } from '@/i18n';
import { kgToLb, lbToKg } from '@/services/nutrition/portions';
import { dayNumber, movingAverage, weightTrend } from '@/services/stats';
import { confirmPastDayEdit } from '@/stores/past-day';
import { toast, toastError } from '@/stores/toast';
import { useTheme } from '@/theme';
import type { WeightEntry } from '@/types/domain';
import { addDays, diffDays, fromDateKey, timeKey, toDateKey, todayKey } from '@/utils/date';
import { Button, Chip, ChipRow, ConfirmDialog, EmptyState, Field, ListRow, NumberField, Screen, SectionTitle, Sheet, TopBar, Txt } from '@/components/ui';
import { TrendChart, type TrendPoint, type TrendTick } from '@/components/charts/Charts';
import { CalendarSheet } from '@/components/meals/DayNavigator';
import { usePastDayWarning } from '@/components/meals/PastDayConfirm';

const RANGES = [30, 90, 180, 365, 0] as const;

/** The first of the month `offset` months after the one holding `key`. */
const monthStart = (key: string, offset = 0) => {
  const d = fromDateKey(key);
  return toDateKey(new Date(d.getFullYear(), d.getMonth() + offset, 1, 12));
};

/**
 * Time axis of the weight chart. Up to ~6 weeks: every seventh day counted back from the
 * end, with the month where it changes. Longer: the first of each month, with the year
 * where it changes. Today is always a tick.
 */
function timeTicks(start: string, end: string, today: string, locale: string, todayWord: string): TrendTick[] {
  const month = (d: string) => fromDateKey(d).toLocaleDateString(locale, { month: 'short' }).replace('.', '');
  const day = (d: string) => String(fromDateKey(d).getDate());
  const out: TrendTick[] = [];
  if (diffDays(end, start) <= 45) {
    for (let d = end; d >= start; d = addDays(d, -7)) {
      out.push(d === today ? { x: dayNumber(d), primary: day(d), secondary: todayWord, strong: true } : { x: dayNumber(d), primary: day(d), secondary: month(d), group: d.slice(0, 7) });
    }
    return out;
  }
  for (let m = monthStart(start) < start ? monthStart(start, 1) : start; m <= end; m = monthStart(m, 1)) {
    out.push({ x: dayNumber(m), primary: month(m), secondary: m.slice(0, 4), group: m.slice(0, 4) });
  }
  if (today >= start && today <= end) out.push({ x: dayNumber(today), primary: todayWord, strong: true });
  return out;
}

function WeightSheet({ visible, entry, onClose }: { visible: boolean; entry: WeightEntry | null; onClose: () => void }) {
  const { t } = useT();
  return (
    <Sheet visible={visible} onClose={onClose} title={entry ? t('common.edit') : t('weight.add')}>
      {visible ? <WeightForm key={entry?.id ?? 'new'} entry={entry} onClose={onClose} /> : null}
    </Sheet>
  );
}

function WeightForm({ entry, onClose }: { entry: WeightEntry | null; onClose: () => void }) {
  const { t } = useT();
  const { weightUnit, dayLabel } = useFormat();
  const [value, setValue] = useState<number | null>(() => {
    const base = entry?.weightKg ?? repos.weight.latest()?.weightKg ?? null;
    return base == null ? null : weightUnit === 'lb' ? Math.round(kgToLb(base) * 10) / 10 : base;
  });
  const [date, setDate] = useState(entry?.date ?? todayKey());
  const [notes, setNotes] = useState(entry?.notes ?? '');
  const [calendar, setCalendar] = useState(false);

  const save = () => {
    if (value == null) return;
    const kg = weightUnit === 'lb' ? lbToKg(value) : value;
    // Moving a weighing to another day changes both days.
    confirmPastDayEdit([date, entry?.date], () => {
      try {
        if (entry) repos.weight.update(entry.id, { weightKg: kg, date, notes: notes.trim() || null });
        else repos.weight.add({ date, weightKg: kg, time: date === todayKey() ? timeKey() : null, notes });
        onClose();
      } catch (e) {
        toastError(e);
      }
    });
  };

  return (
    <>
      <View style={styles.sheet}>
        <NumberField value={value} onChange={setValue} stepper step={0.1} decimals={1} min={20} max={900} suffix={weightUnit} accessibilityLabel={t('weight.value')} />
        <ChipRow style={styles.chips}>
          <Chip label={t('common.today')} selected={date === todayKey()} onPress={() => setDate(todayKey())} />
          <Chip label={t('common.yesterday')} selected={date === addDays(todayKey(), -1)} onPress={() => setDate(addDays(todayKey(), -1))} />
          <Chip label={date !== todayKey() && date !== addDays(todayKey(), -1) ? dayLabel(date, 'short') : t('common.date')} selected={date !== todayKey() && date !== addDays(todayKey(), -1)} onPress={() => setCalendar(true)} />
        </ChipRow>
        <Field label={`${t('common.notes')} (${t('common.optional')})`} value={notes} onChangeText={setNotes} maxLength={200} />
        <Button label={t('common.save')} size="lg" onPress={save} disabled={value == null} />
      </View>
      <CalendarSheet visible={calendar} date={date} onClose={() => setCalendar(false)} onPick={(d) => { setDate(d); setCalendar(false); }} />
    </>
  );
}

export default function WeightScreen() {
  const { c, radius } = useTheme();
  const { t } = useT();
  const { bodyWeight, num, dayLabel, weightUnit, locale } = useFormat();
  const params = useLocalSearchParams<{ add?: string }>();
  const entries = useWeights();
  const [range, setRange] = useState<(typeof RANGES)[number]>(90);
  const [sheet, setSheet] = useState<{ entry: WeightEntry | null } | null>(params.add === '1' ? { entry: null } : null);
  const [toDelete, setToDelete] = useState<WeightEntry | null>(null);
  const deleteWarning = usePastDayWarning(toDelete?.date ?? null);

  const avg = useMemo(() => movingAverage(entries), [entries]);
  const trend = useMemo(() => weightTrend(entries), [entries]);
  const latest = entries[entries.length - 1];
  const first = entries[0];
  const conv = (kg: number) => (weightUnit === 'lb' ? kgToLb(kg) : kg);
  const latestAvg = avg[avg.length - 1];

  // The chart spans the chosen period up to today; "Vedi tutto" starts at the first weigh-in.
  const chart = useMemo(() => {
    const today = todayKey();
    const lastDate = entries[entries.length - 1]?.date ?? today;
    const end = lastDate > today ? lastDate : today;
    const firstDate = entries[0]?.date ?? end;
    const start = range === 0 ? (firstDate < addDays(end, -6) ? firstDate : addDays(end, -6)) : addDays(today, -range);
    const inPeriod = (d: string) => d >= start && d <= end;
    const avgByDate = new Map(avg.map((a) => [a.date, a.value]));
    const dayName = (d: string) => {
      const name = fromDateKey(d).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short' });
      return d === today ? `${t('common.today')}, ${name}` : name;
    };
    const points: TrendPoint[] = entries.filter((e) => inPeriod(e.date)).map((e) => {
      const mean = avgByDate.get(e.date);
      return {
        key: e.id,
        x: dayNumber(e.date),
        y: conv(e.weightKg),
        label: [dayName(e.date), bodyWeight(e.weightKg), mean != null ? t('weight.readoutAverage', { value: bodyWeight(mean) }) : null].filter(Boolean).join(' · '),
      };
    });
    return {
      points,
      average: avg.filter((a) => inPeriod(a.date)).map((a) => ({ x: dayNumber(a.date), y: conv(a.value) })),
      domain: [dayNumber(start), dayNumber(end)] as [number, number],
      ticks: timeTicks(start, end, today, locale, t('progress.todayTick')),
    };
    // conv only depends on weightUnit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, avg, range, locale, weightUnit, bodyWeight, t]);

  return (
    <Screen
      header={<TopBar title={t('weight.title')} actions={[{ icon: Plus, label: t('weight.add'), onPress: () => setSheet({ entry: null }) }]} />}
    >
      {entries.length === 0 ? (
        <EmptyState icon={Scale} title={t('weight.empty')} body={t('weight.emptyBody')} action={{ label: t('weight.add'), onPress: () => setSheet({ entry: null }) }} />
      ) : (
        <>
          <View style={[styles.plate, { backgroundColor: c.plateBg, borderRadius: radius.xl }]}>
            <Txt variant="caption" color={c.plateInk2}>
              {t('weight.average')}
            </Txt>
            <Txt variant="display" color={c.plateInk} tabular>
              {num(conv(latestAvg?.value ?? latest.weightKg), 1)}
              <Txt variant="titleLarge" color={c.plateInk}>{` ${weightUnit}`}</Txt>
            </Txt>
            <Txt variant="bodyStrong" color={c.plateInk2}>
              {trend ? (trend.direction === 'flat' ? t('weight.trendFlat') : trend.direction === 'down' ? t('weight.trendDown') : t('weight.trendUp')) : ''}
              {first && latest && first.id !== latest.id
                ? ` · ${t('weight.sinceFirst')}: ${latest.weightKg - first.weightKg > 0 ? '+' : ''}${num(conv(latest.weightKg) - conv(first.weightKg), 1)} ${weightUnit}`
                : ''}
            </Txt>
          </View>

          <ChipRow style={styles.ranges}>
            {RANGES.map((r) => (
              <Chip key={r} label={r === 0 ? t('common.seeAll') : t(`progress.ranges.${r}`)} selected={range === r} onPress={() => setRange(r)} />
            ))}
          </ChipRow>
          <View style={styles.gutter}>
            {chart.points.length > 0 ? (
              <TrendChart
                points={chart.points}
                average={chart.average}
                domain={chart.domain}
                ticks={chart.ticks}
                minSpan={weightUnit === 'lb' ? 2 : 1}
                format={(v) => num(v, 1)}
                accessibilityLabel={t('weight.trend')}
              />
            ) : (
              <View style={[styles.emptyRange, { borderColor: c.line }]}>
                <Txt variant="body" tone="ink2" align="center">
                  {t('weight.emptyRange')}
                </Txt>
              </View>
            )}
            <Txt variant="bodySmall" tone="ink2" style={styles.note}>
              {t('weight.note')}
            </Txt>
          </View>

          <SectionTitle title={t('weight.history')} />
          {[...entries].reverse().map((e) => (
            <ListRow
              key={e.id}
              title={bodyWeight(e.weightKg)}
              subtitle={[dayLabel(e.date), e.time, e.notes].filter(Boolean).join(' · ')}
              onPress={() => setSheet({ entry: e })}
              onLongPress={() => setToDelete(e)}
            />
          ))}
        </>
      )}
      <WeightSheet visible={sheet != null} entry={sheet?.entry ?? null} onClose={() => setSheet(null)} />
      <ConfirmDialog
        visible={toDelete != null}
        title={t('weight.deleteConfirm')}
        body={deleteWarning ?? undefined}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        destructive
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) {
            const removed = toDelete;
            repos.weight.delete(removed.id);
            toast(t('data.deleted'), { label: t('common.undo'), onPress: () => repos.weight.add(removed) });
          }
          setToDelete(null);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  gutter: { paddingHorizontal: 20 },
  plate: { marginHorizontal: 20, padding: 20, gap: 4 },
  ranges: { paddingVertical: 8 },
  note: { marginTop: 8 },
  emptyRange: { height: 160, marginTop: 24, justifyContent: 'center', paddingHorizontal: 24, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
  sheet: { paddingHorizontal: 20, gap: 12 },
  chips: { paddingHorizontal: 0 },
});
