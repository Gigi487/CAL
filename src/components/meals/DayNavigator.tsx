import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { repos } from '@/database/client';
import { useDbQuery } from '@/hooks/useDbQuery';
import { useFormat } from '@/hooks/useFormat';
import { localeOf, useT } from '@/i18n';
import { useTheme } from '@/theme';
import { addDays, fromDateKey, startOfMonth, toDateKey, todayKey } from '@/utils/date';
import { IconButton, Sheet, Tap, Txt } from '@/components/ui';

/** Previous / next day, the date, and a calendar. Shared by Home and Diary. */
export function DayNavigator({ date, onChange, trailing }: { date: string; onChange: (d: string) => void; trailing?: React.ReactNode }) {
  const { t } = useT();
  const { dayLabel, fullDate } = useFormat();
  const [open, setOpen] = useState(false);
  const isToday = date === todayKey();
  return (
    <View style={styles.bar}>
      <IconButton icon={ChevronLeft} label={t('a11y.previousDay')} onPress={() => onChange(addDays(date, -1))} />
      <Tap onPress={() => setOpen(true)} scale={1} ripple={false} style={styles.title} accessibilityLabel={`${fullDate(date)}. ${t('a11y.openCalendar')}`}>
        <Txt variant="title" numberOfLines={1}>
          {dayLabel(date)}
        </Txt>
        {dayLabel(date) !== fullDate(date) ? (
          <Txt variant="bodySmall" tone="ink2" numberOfLines={1}>
            {fullDate(date)}
          </Txt>
        ) : null}
      </Tap>
      <IconButton icon={ChevronRight} label={t('a11y.nextDay')} onPress={() => onChange(addDays(date, 1))} disabled={isToday} />
      <IconButton icon={CalendarDays} label={t('a11y.openCalendar')} onPress={() => setOpen(true)} />
      {trailing}
      <CalendarSheet visible={open} date={date} onClose={() => setOpen(false)} onPick={(d) => { onChange(d); setOpen(false); }} />
    </View>
  );
}

/** Month grid; days with entries carry a small semola tick. Future days disabled. */
export function CalendarSheet({ visible, date, onClose, onPick, title }: { visible: boolean; date: string; onClose: () => void; onPick: (d: string) => void; title?: string }) {
  const { c, radius } = useTheme();
  const { t, lang } = useT();
  const [month, setMonth] = useState(startOfMonth(date));
  const today = todayKey();
  const first = fromDateKey(month);
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const monthEnd = toDateKey(new Date(first.getFullYear(), first.getMonth(), daysInMonth, 12));
  const logged = useDbQuery(() => new Set(repos.diary.loggedDates(month, monthEnd)), [month, monthEnd], ['summaries']);
  const weekdays = useMemo(() => {
    const base = new Date(2024, 0, 1, 12); // a Monday
    return Array.from({ length: 7 }, (_, i) => new Date(base.getTime() + i * 86_400_000).toLocaleDateString(localeOf(lang), { weekday: 'narrow' }));
  }, [lang]);
  const cells: (string | null)[] = [...Array.from({ length: lead }, () => null), ...Array.from({ length: daysInMonth }, (_, i) => addDays(month, i))];
  const monthTitle = first.toLocaleDateString(localeOf(lang), { month: 'long', year: 'numeric' });
  const shiftMonth = (dir: number) => setMonth(toDateKey(new Date(first.getFullYear(), first.getMonth() + dir, 1, 12)));

  return (
    <Sheet visible={visible} onClose={onClose} title={title ?? t('diary.calendar')}>
      <View style={styles.calHeader}>
        <IconButton icon={ChevronLeft} label="prev" onPress={() => shiftMonth(-1)} />
        <Txt variant="title" style={styles.capitalize}>
          {monthTitle}
        </Txt>
        <IconButton icon={ChevronRight} label="next" onPress={() => shiftMonth(1)} disabled={monthEnd >= today} />
      </View>
      <View style={styles.grid}>
        {weekdays.map((w, i) => (
          <Txt key={`w${i}`} variant="caption" tone="ink3" align="center" style={styles.cell}>
            {w.toUpperCase()}
          </Txt>
        ))}
        {cells.map((d, i) => {
          if (!d) return <View key={`e${i}`} style={styles.cell} />;
          const selected = d === date;
          const future = d > today;
          return (
            <Tap
              key={d}
              disabled={future}
              onPress={() => onPick(d)}
              scale={0.9}
              ripple={false}
              style={styles.cell}
              accessibilityLabel={fromDateKey(d).toLocaleDateString(localeOf(lang), { day: 'numeric', month: 'long' })}
              accessibilityState={{ selected }}
            >
              <View style={[styles.day, { borderRadius: radius.pill, backgroundColor: selected ? c.semola : 'transparent', borderColor: d === today && !selected ? c.line : 'transparent' }]}>
                <Txt variant="bodyStrong" tabular color={selected ? c.onAccent : future ? c.ink3 : c.ink}>
                  {Number(d.slice(8))}
                </Txt>
              </View>
              <View style={[styles.tick, { backgroundColor: logged.has(d) ? (selected ? c.semola : c.semola) : 'transparent' }]} />
            </Tap>
          );
        })}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', height: 64, paddingHorizontal: 4 },
  title: { flex: 1, paddingHorizontal: 4, minHeight: 48, justifyContent: 'center' },
  calHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 },
  capitalize: { textTransform: 'capitalize' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, paddingBottom: 8 },
  cell: { width: `${100 / 7}%`, height: 52, alignItems: 'center', justifyContent: 'center' },
  day: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  tick: { width: 14, height: 3, borderRadius: 2, marginTop: 2 },
});
