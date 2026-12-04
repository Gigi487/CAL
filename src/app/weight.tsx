import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { Trash2, Weight } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { repos } from '@/database/client';
import { availablePeriods, averageRuns, defaultPeriod, groupByWeek, inWindow, periodChange, timeTicks, windowFor, type WeightPeriod, type WeightWeek } from '@/features/weight/trend';
import { useWeights } from '@/hooks/useData';
import { useFormat } from '@/hooks/useFormat';
import { useT } from '@/i18n';
import { kgToLb, lbToKg } from '@/services/nutrition/portions';
import { dayNumber, movingAverage, weightTrend } from '@/services/stats';
import { confirmPastDayEdit } from '@/stores/past-day';
import { toast, toastError } from '@/stores/toast';
import { useTheme } from '@/theme';
import type { WeightEntry } from '@/types/domain';
import { addDays, fromDateKey, startOfWeek, timeKey, todayKey } from '@/utils/date';
import { Button, Chip, ChipRow, ConfirmDialog, EmptyState, Field, NumberField, Screen, SectionTitle, Segmented, Sheet, Tap, TopBar, Txt } from '@/components/ui';
import { WeightChart } from '@/components/charts/WeightChart';
import { CalendarSheet } from '@/components/meals/DayNavigator';
import { usePastDayWarning } from '@/components/meals/PastDayConfirm';

/** History rows shown at first; "Mostra altre" adds as many again. */
const PAGE = 30;

const periodKey = (p: WeightPeriod) => String(p) as '30' | '90' | '365' | 'all';
const periodOf = (k: string): WeightPeriod => (k === 'all' ? 'all' : (Number(k) as 30 | 90 | 365));

function WeightSheet({ visible, entry, onClose, onDelete }: { visible: boolean; entry: WeightEntry | null; onClose: () => void; onDelete: (e: WeightEntry) => void }) {
  const { t } = useT();
  return (
    <Sheet visible={visible} onClose={onClose} title={entry ? t('weight.edit') : t('weight.add')}>
      {visible ? <WeightForm key={entry?.id ?? 'new'} entry={entry} onClose={onClose} onDelete={onDelete} /> : null}
    </Sheet>
  );
}

function WeightForm({ entry, onClose, onDelete }: { entry: WeightEntry | null; onClose: () => void; onDelete: (e: WeightEntry) => void }) {
  const { t } = useT();
  const { weightUnit, dayLabel } = useFormat();
  const [value, setValue] = useState<number | null>(() => {
    const base = entry?.weightKg ?? repos.weight.latest()?.weightKg ?? null;
    return base == null ? null : weightUnit === 'lb' ? Math.round(kgToLb(base) * 10) / 10 : base;
  });
  const [date, setDate] = useState(entry?.date ?? todayKey());
  const [notes, setNotes] = useState(entry?.notes ?? '');
  const [calendar, setCalendar] = useState(false);
  const today = todayKey();
  const yesterday = addDays(today, -1);
  const otherDay = date !== today && date !== yesterday;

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
          <Chip label={t('common.today')} selected={date === today} onPress={() => setDate(today)} />
          <Chip label={t('common.yesterday')} selected={date === yesterday} onPress={() => setDate(yesterday)} />
          <Chip label={otherDay ? dayLabel(date, 'short') : t('common.date')} selected={otherDay} onPress={() => setCalendar(true)} />
        </ChipRow>
        <Field label={`${t('common.notes')} (${t('common.optional')})`} value={notes} onChangeText={setNotes} maxLength={200} />
        <Button label={t('common.save')} size="lg" onPress={save} disabled={value == null} />
        {entry ? <Button label={t('weight.delete')} variant="dangerText" icon={Trash2} onPress={() => onDelete(entry)} /> : null}
      </View>
      <CalendarSheet visible={calendar} date={date} onClose={() => setCalendar(false)} onPick={(d) => { setDate(d); setCalendar(false); }} />
    </>
  );
}

/** A label with its figure on the right, between hairlines (as in Progressi). */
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
      <Txt variant="title" tabular numberOfLines={1}>
        {value}
      </Txt>
    </View>
  );
}

export default function WeightScreen() {
  const { c, radius } = useTheme();
  const { t, lang } = useT();
  const { num, weightUnit, locale, shortDate, periodLabel } = useFormat();
  const params = useLocalSearchParams<{ add?: string }>();
  const entries = useWeights();
  const [periodChoice, setPeriodChoice] = useState<WeightPeriod | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [sheet, setSheet] = useState<{ entry: WeightEntry | null } | null>(params.add === '1' ? { entry: null } : null);
  const [toDelete, setToDelete] = useState<WeightEntry | null>(null);
  const deleteWarning = usePastDayWarning(toDelete?.date ?? null);

  const today = todayKey();
  const yesterday = addDays(today, -1);
  const first = entries[0] ?? null;
  const latest = entries[entries.length - 1] ?? null;
  const avg = useMemo(() => movingAverage(entries), [entries]);
  const trend = useMemo(() => weightTrend(entries), [entries]);
  const available = useMemo(() => availablePeriods(first?.date ?? null, today), [first?.date, today]);
  const period = periodChoice != null && available.includes(periodChoice) ? periodChoice : defaultPeriod(available);
  const conv = (kg: number) => (weightUnit === 'lb' ? kgToLb(kg) : kg);
  /** Always one decimal ("75,0"), so the figures on this screen line up and compare. */
  const one = (v: number) => {
    const s = num(v, 1);
    return /[.,]\d$/.test(s) ? s : `${s}${lang === 'it' ? ',' : '.'}0`;
  };
  const bodyWeight = (kg: number) => `${one(conv(kg))} ${weightUnit}`;
  /** A change with its sign ("−0,4 kg"); a change that rounds to zero carries none. */
  const signed = (kg: number) => {
    const v = Math.round(conv(kg) * 10) / 10;
    return `${v > 0 ? '+' : v < 0 ? '−' : ''}${one(Math.abs(v))} ${weightUnit}`;
  };
  const relDay = (d: string) => (d === today ? t('common.today').toLowerCase() : d === yesterday ? t('common.yesterday').toLowerCase() : shortDate(d));
  const longDay = (d: string) => {
    if (d === today) return t('common.today');
    if (d === yesterday) return t('common.yesterday');
    const s = fromDateKey(d).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  };

  /** "25 set – 4 dic", with the years when the span leaves the current one. */
  const changeSpan = (from: string, to: string) => {
    const year = (d: string) => fromDateKey(d).getFullYear();
    const withYear = year(from) !== year(to) || year(to) !== year(today);
    const fmt = (d: string) => (withYear ? `${shortDate(d)} ${year(d)}` : shortDate(d));
    return { from: fmt(from), to: fmt(to) };
  };

  const view = useMemo(() => {
    if (!first || !latest) return null;
    const win = windowFor(period, first.date, latest.date, today);
    const inside = entries.filter((e) => inWindow(e.date, win));
    const k = (kg: number) => (weightUnit === 'lb' ? kgToLb(kg) : kg);
    return {
      win,
      inside,
      points: inside.map((e) => ({ key: e.id, x: dayNumber(e.date), y: k(e.weightKg) })),
      runs: averageRuns(avg.filter((a) => inWindow(a.date, win))).map((run) => run.map((a) => ({ x: dayNumber(a.date), y: k(a.value) }))),
      domain: [dayNumber(win.start), dayNumber(win.end)] as [number, number],
      ticks: timeTicks(win, today, locale, t('progress.todayTick')).map((tk) => ({ ...tk, x: dayNumber(tk.date) })),
      change: periodChange(avg, win),
      weeks: groupByWeek(inside),
    };
  }, [entries, avg, first, latest, period, today, locale, weightUnit, t]);

  const avgByDate = useMemo(() => new Map(avg.map((a) => [a.date, a.value])), [avg]);
  const distinctDays = avgByDate.size;
  const selected = selectedKey != null ? (view?.inside.find((e) => e.id === selectedKey) ?? null) : null;
  const latestAvg = avg[avg.length - 1] ?? null;

  const choosePeriod = (p: WeightPeriod) => {
    setPeriodChoice(p);
    setSelectedKey(null);
    setShown(PAGE);
  };
  const clearSelection = () => {
    setSelectedKey(null);
    void Haptics.selectionAsync();
  };

  const footer = <Button label={t('weight.add')} size="lg" onPress={() => setSheet({ entry: null })} />;

  // The plate: today's 7-day average, or the weighing under the finger on the chart.
  let plate: { caption: string; figureKg: number; line1: string; line2: string; line1Muted?: boolean } | null = null;
  if (selected) {
    const mean = avgByDate.get(selected.date);
    plate = {
      caption: [longDay(selected.date), selected.time].filter(Boolean).join(' · '),
      figureKg: selected.weightKg,
      line1: mean != null ? t('weight.selectedAverage', { value: bodyWeight(mean) }) : '',
      line2: selected.notes ?? t('weight.tapToReturn'),
    };
  } else if (latest && latestAvg) {
    const direction = trend ? (trend.direction === 'flat' ? t('weight.trendFlat') : trend.direction === 'down' ? t('weight.trendDown') : t('weight.trendUp')) : '';
    plate =
      distinctDays < 2
        ? { caption: t('weight.firstWeighing'), figureKg: latest.weightKg, line1: [longDay(latest.date), latest.time].filter(Boolean).join(' · '), line2: '' }
        : {
            caption: latestAvg.date === today ? t('weight.averageNow') : t('weight.averageUntil', { date: shortDate(latestAvg.date) }),
            figureKg: latestAvg.value,
            line1Muted: !trend,
            line1: !trend
              ? t('weight.paceSoon')
              : Math.abs(Math.round(conv(trend.perWeekKg) * 10)) === 0
                ? direction
                : `${direction} · ${t('weight.perWeek', { value: signed(trend.perWeekKg) })}`,
            line2: t('weight.latest', { value: bodyWeight(latest.weightKg), day: relDay(latest.date) }),
          };
  }

  const weekTitle = (w: WeightWeek) => {
    const thisWeek = startOfWeek(today);
    if (w.start === thisWeek) return t('weight.thisWeek');
    if (w.start === addDays(thisWeek, -7)) return t('weight.lastWeek');
    const a = fromDateKey(w.start);
    const b = fromDateKey(w.end);
    const year = b.getFullYear() !== fromDateKey(today).getFullYear() ? ` ${b.getFullYear()}` : '';
    const month = (d: Date) => d.toLocaleDateString(locale, { month: 'short' }).replace('.', '');
    return a.getMonth() === b.getMonth() ? `${a.getDate()}–${b.getDate()} ${month(b)}${year}` : `${a.getDate()} ${month(a)} – ${b.getDate()} ${month(b)}${year}`;
  };

  // History of the period, week by week, a page at a time.
  let budget = shown;
  const weeks: WeightWeek[] = [];
  for (const w of view?.weeks ?? []) {
    if (budget <= 0) break;
    weeks.push(budget >= w.entries.length ? w : { ...w, entries: w.entries.slice(0, budget) });
    budget -= w.entries.length;
  }
  const hidden = (view?.inside.length ?? 0) - shown;

  return (
    <Screen header={<TopBar title={t('weight.title')} />} footer={footer}>
      {!view || !plate ? (
        <EmptyState icon={Weight} title={t('weight.empty')} body={t('weight.emptyBody')} />
      ) : (
        <>
          <PlateFrame
            onClear={selected ? clearSelection : undefined}
            label={[plate.caption, bodyWeight(plate.figureKg), plate.line1, plate.line2].filter(Boolean).join(', ')}
            hint={selected ? t('weight.backToNow') : undefined}
            style={{ backgroundColor: c.plateBg, borderRadius: radius.xl }}
          >
            <Txt variant="bodySmall" color={c.plateInk2} numberOfLines={1}>
              {plate.caption}
            </Txt>
            <Txt variant="display" color={c.plateInk} tabular numberOfLines={1} maxFontSizeMultiplier={1} adjustsFontSizeToFit minimumFontScale={0.6}>
              {one(conv(plate.figureKg))}
              <Txt variant="titleLarge" color={c.plateInk} maxFontSizeMultiplier={1}>{` ${weightUnit}`}</Txt>
            </Txt>
            {plate.line1 ? (
              <Txt variant={plate.line1Muted ? 'bodySmall' : 'bodyStrong'} color={plate.line1Muted ? c.plateInk2 : c.plateInk} tabular numberOfLines={2}>
                {plate.line1}
              </Txt>
            ) : null}
            {plate.line2 ? (
              <Txt variant="bodySmall" color={c.plateInk2} tabular numberOfLines={2}>
                {plate.line2}
              </Txt>
            ) : null}
          </PlateFrame>

          {distinctDays < 2 ? (
            <Txt variant="body" tone="ink2" style={styles.onlyOne}>
              {t('weight.onlyOne')}
            </Txt>
          ) : (
            <>
              <View style={styles.periods}>
                {available.length > 1 ? (
                  <Segmented
                    options={available.map((p) => ({ value: periodKey(p), label: t(`weight.periods.${periodKey(p)}`) }))}
                    value={periodKey(period)}
                    onChange={(k) => choosePeriod(periodOf(k))}
                  />
                ) : null}
                <Txt variant="bodySmall" tone="ink2" tabular style={available.length > 1 ? styles.periodLabel : null}>
                  {`${periodLabel(view.win.start, view.win.end)} · ${view.inside.length === 1 ? t('weight.countOne') : t('weight.countMany', { count: num(view.inside.length) })}`}
                </Txt>
              </View>

              <View style={styles.chart}>
                <WeightChart
                  points={view.points}
                  runs={view.runs}
                  domain={view.domain}
                  ticks={view.ticks}
                  selectedKey={selected?.id ?? null}
                  onSelect={setSelectedKey}
                  minSpan={weightUnit === 'lb' ? 4 : 2}
                  format={(v) => num(v, 1)}
                  accessibilityLabel={t('weight.trend')}
                  accessibilityValue={[plate.caption, bodyWeight(plate.figureKg), plate.line1].filter(Boolean).join(', ')}
                  accessibilityHint={t('weight.trendHint')}
                />
                <View style={styles.legend} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                  <View style={styles.legendItem}>
                    <Svg width={10} height={10}>
                      <Circle cx={5} cy={5} r={3} fill={c.ink3} />
                    </Svg>
                    <Txt variant="caption" tone="ink3">
                      {t('weight.legendWeighings')}
                    </Txt>
                  </View>
                  <View style={styles.legendItem}>
                    <Svg width={20} height={10}>
                      <Line x1={2} x2={18} y1={5} y2={5} stroke={c.semola} strokeWidth={2.5} strokeLinecap="round" />
                    </Svg>
                    <Txt variant="caption" tone="ink3">
                      {t('weight.legendAverage')}
                    </Txt>
                  </View>
                </View>
                <Txt variant="caption" tone="ink3" style={styles.note}>
                  {t('weight.note')}
                </Txt>
              </View>

              <View style={[styles.table, { borderTopColor: c.line }]}>
                <StatRow
                  label={t('weight.change')}
                  value={view.change ? signed(view.change.deltaKg) : '–'}
                  help={view.change ? t('weight.changeHelp', changeSpan(view.change.from.date, view.change.to.date)) : t('weight.changeNone')}
                />
              </View>
            </>
          )}

          <SectionTitle title={t('weight.history')} style={styles.historyTitle} />
          {weeks.map((w) => (
            <View key={w.start}>
              <View style={styles.weekHead}>
                <Txt variant="label" tone="ink2" accessibilityRole="header">
                  {weekTitle(w)}
                </Txt>
                {w.entries.length > 1 ? (
                  <Txt variant="bodySmall" tone="ink2" tabular>
                    {t('weight.weekAverage', { value: bodyWeight(w.averageKg) })}
                  </Txt>
                ) : null}
              </View>
              {w.entries.map((e) => {
                const sub = [e.time, e.notes].filter(Boolean).join(' · ');
                return (
                  <Tap
                    key={e.id}
                    scale={1}
                    onPress={() => setSheet({ entry: e })}
                    onLongPress={() => setToDelete(e)}
                    style={[styles.row, { borderBottomColor: c.lineSoft }, e.id === selected?.id ? { backgroundColor: c.surface1 } : null]}
                    accessibilityLabel={[longDay(e.date), bodyWeight(e.weightKg), sub].filter(Boolean).join(', ')}
                    accessibilityHint={t('common.edit')}
                  >
                    <View style={styles.flex}>
                      <Txt variant="body" numberOfLines={1}>
                        {longDay(e.date)}
                      </Txt>
                      {sub ? (
                        <Txt variant="bodySmall" tone="ink2" numberOfLines={2}>
                          {sub}
                        </Txt>
                      ) : null}
                    </View>
                    <Txt variant="bodyStrong" tabular>
                      {bodyWeight(e.weightKg)}
                    </Txt>
                  </Tap>
                );
              })}
            </View>
          ))}
          {hidden > 0 ? <Button label={t('weight.showMore')} variant="text" onPress={() => setShown((n) => n + PAGE)} style={styles.more} /> : null}
        </>
      )}
      <WeightSheet
        visible={sheet != null}
        entry={sheet?.entry ?? null}
        onClose={() => setSheet(null)}
        onDelete={(e) => {
          setSheet(null);
          setToDelete(e);
        }}
      />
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

/** The inverted plate; while a weighing is selected it becomes a button that returns to today's average. */
function PlateFrame({ children, onClear, label, hint, style }: { children: ReactNode; onClear?: () => void; label: string; hint?: string; style: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  if (onClear) {
    return (
      <Tap onPress={onClear} scale={1} rippleColor={c.plateLine} style={[styles.plate, style]} accessibilityLabel={label} accessibilityHint={hint}>
        {children}
      </Tap>
    );
  }
  return (
    <View style={[styles.plate, style]} accessible accessibilityLabel={label}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  plate: { marginHorizontal: 20, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 18, gap: 2, overflow: 'hidden' },
  onlyOne: { paddingHorizontal: 20, marginTop: 16 },
  periods: { paddingHorizontal: 20, marginTop: 20 },
  periodLabel: { marginTop: 10 },
  chart: { paddingHorizontal: 20, marginTop: 12 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4, marginTop: 4 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  note: { marginTop: 4 },
  table: { marginHorizontal: 20, marginTop: 20, borderTopWidth: StyleSheet.hairlineWidth },
  statRow: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingVertical: 10, gap: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  historyTitle: { marginTop: 16 },
  weekHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 56, paddingHorizontal: 20, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  more: { alignSelf: 'flex-start', marginHorizontal: 8, marginTop: 4 },
  sheet: { paddingHorizontal: 20, gap: 12 },
  chips: { paddingHorizontal: 0 },
});
