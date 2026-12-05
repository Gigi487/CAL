import { router } from 'expo-router';
import { ChevronRight, Copy, GlassWater, PencilLine, PenLine, ScanLine, Scale, Search, type LucideIcon } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { repos } from '@/database/client';
import { useDay, useGoals, useWaterTotal } from '@/hooks/useData';
import { useDbQuery } from '@/hooks/useDbQuery';
import { useFormat } from '@/hooks/useFormat';
import { useInsightText } from '@/hooks/useInsightText';
import { useT } from '@/i18n';
import { macroEnergyKcal } from '@/services/nutrition/calc';
import { computeInsights } from '@/services/insights';
import { useAppStore, useSettings } from '@/stores/app';
import { confirmPastDayEdit } from '@/stores/past-day';
import { toast, toastError } from '@/stores/toast';
import { useTheme } from '@/theme';
import type { MealType } from '@/types/domain';
import { addDays, timeKey, todayKey } from '@/utils/date';
import { Avatar, Button, Chip, Screen, SectionTitle, Sheet, Tap, Txt } from '@/components/ui';
import { DayJar } from '@/components/nutrition/DayJar';
import { MacroRows, NutrientGrid, RemainingPlate } from '@/components/nutrition/Summary';
import { DayNavigator } from '@/components/meals/DayNavigator';
import { MealSummaryRow, mealForNow } from '@/components/meals/MealParts';

const HOME_MEALS: MealType[] = ['breakfast', 'morning_snack', 'lunch', 'afternoon_snack', 'dinner', 'evening_snack'];

function greetingKey(h: number) {
  return h < 12 ? 'greeting.morning' : h < 18 ? 'greeting.afternoon' : 'greeting.evening';
}

export default function HomeScreen() {
  const { c, radius } = useTheme();
  const { t } = useT();
  const { width } = useWindowDimensions();
  const { num } = useFormat();
  const insightText = useInsightText('insights');
  const settings = useSettings();
  const date = useAppStore((s) => s.selectedDate);
  const setDate = useAppStore((s) => s.setDate);
  const day = useDay(date);
  const goals = useGoals(date);
  const waterMl = useWaterTotal(date);
  const [copyOpen, setCopyOpen] = useState(false);
  const isToday = date === todayKey();
  const now = new Date();

  const kcal = macroEnergyKcal(day.totals);
  const insight = useMemo(
    () => computeInsights({ isToday, hour: now.getHours(), meals: day.meals, totals: day.totals, goals, waterMl })[0] ?? null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [day, goals, waterMl, isToday],
  );

  const greeting = t(greetingKey(now.getHours()));
  const title = settings.name ? t('greeting.withName', { greeting, name: settings.name }) : greeting;
  const status = day.entryCount === 0 ? t('home.dayStatus.empty') : day.entryCount === 1 ? t('home.dayStatus.oneEntry') : t('home.dayStatus.inProgress', { count: day.entryCount });
  const defaultMeal = isToday ? mealForNow() : 'lunch';

  const addWater = () =>
    confirmPastDayEdit(date, () => {
      try {
        const id = repos.water.add(date, 250, date === todayKey() ? timeKey() : null);
        toast(t('water.added', { value: 250 }), { label: t('common.undo'), onPress: () => repos.water.delete(id) });
      } catch (e) {
        toastError(e);
      }
    });

  // Four logging cells in one row; on very narrow phones they regroup two by two instead of shrinking.
  const actions: { icon: LucideIcon; label: string; onPress: () => void; color?: string }[] = [
    { icon: PencilLine, label: t('home.quick.write'), onPress: () => router.push({ pathname: '/write', params: { date, meal: defaultMeal } }) },
    { icon: ScanLine, label: t('home.quick.scan'), onPress: () => router.push({ pathname: '/scan', params: { date, meal: defaultMeal } }) },
    { icon: Search, label: t('home.quick.search'), onPress: () => router.push({ pathname: '/add', params: { date, meal: defaultMeal } }) },
    { icon: GlassWater, label: t('home.quick.water', { value: 250 }), onPress: addWater, color: c.acqua },
  ];
  const columns = width < 340 ? 2 : 4;
  // The brief's other quick actions: one ruled row of text actions under the meals.
  const more: { icon: LucideIcon; label: string; onPress: () => void }[] = [
    { icon: PenLine, label: t('home.quick.manual'), onPress: () => router.push({ pathname: '/food/edit', params: { date, meal: defaultMeal, log: '1' } }) },
    { icon: Scale, label: t('home.quick.weight'), onPress: () => router.push({ pathname: '/weight', params: { add: '1' } }) },
    { icon: Copy, label: t('home.quick.copyYesterday'), onPress: () => setCopyOpen(true) },
  ];
  const meals = day.meals.filter((m) => HOME_MEALS.includes(m.type) || m.entries.length > 0);

  return (
    <Screen
      contentContainerStyle={styles.content}
      header={
        <DayNavigator
          date={date}
          onChange={setDate}
          trailing={
            <Tap onPress={() => router.navigate('/profile')} style={[styles.avatar, { backgroundColor: c.surface2 }]} accessibilityLabel={t('a11y.profile')} scale={0.92}>
              <Avatar uri={settings.avatarUri} name={settings.name} size={40} initialVariant="label" />
            </Tap>
          }
        />
      }
    >
      <View style={styles.hello}>
        <Txt variant="headline" numberOfLines={2}>
          {title}
        </Txt>
        <Txt variant="bodySmall" tone="ink2">
          {status}
        </Txt>
      </View>

      <View style={styles.hero}>
        <DayJar proteinKcal={kcal.protein} carbsKcal={kcal.carbs} fatKcal={kcal.fat} targetKcal={goals.calories} />
        <RemainingPlate consumed={day.totals.energyKcal ?? 0} goal={goals.calories} />
      </View>

      <MacroRows totals={day.totals} goals={goals} style={styles.gutter} />
      <NutrientGrid totals={day.totals} partial={day.meals.flatMap((m) => m.entries.map((e) => e.nutrients))} style={[styles.gutter, styles.grid]} />

      <View style={[styles.actions, styles.gutter]}>
        {actions.map((a) => (
          <View key={a.label} style={{ width: `${100 / columns}%`, padding: 4 }}>
            <Tap onPress={a.onPress} haptic="light" style={[styles.action, { backgroundColor: c.surface1, borderRadius: radius.lg }]} accessibilityLabel={a.label}>
              <a.icon size={24} color={a.color ?? c.semolaText} strokeWidth={1.9} />
              <Txt variant="caption" align="center" numberOfLines={2} style={styles.actionLabel}>
                {a.label}
              </Txt>
            </Tap>
          </View>
        ))}
      </View>

      <SectionTitle
        title={t('home.meals')}
        action={{ label: t('home.water', { value: `${num(waterMl / 1000, 2)} l`, goal: `${num(goals.waterMl / 1000, 1)} l` }), onPress: () => router.push('/water') }}
        style={styles.mealsTitle}
      />
      {meals.map((m) => (
        <MealSummaryRow key={m.type} meal={m} date={date} />
      ))}

      <View style={[styles.more, { borderColor: c.line }]}>
        {more.map((a, i) => (
          <Tap
            key={a.label}
            onPress={a.onPress}
            haptic="light"
            scale={0.97}
            style={[styles.moreItem, { borderLeftColor: c.line, borderLeftWidth: i === 0 ? 0 : StyleSheet.hairlineWidth }]}
            accessibilityLabel={a.label}
          >
            <a.icon size={18} color={c.semolaText} strokeWidth={1.9} />
            <Txt variant="label" numberOfLines={2} style={styles.moreLabel}>
              {a.label}
            </Txt>
          </Tap>
        ))}
      </View>

      {insight ? (
        insight.kind === 'start_day' ? (
          <Txt variant="bodySmall" tone="ink2" style={[styles.insight, { borderBottomColor: c.line }]}>
            {insightText(insight)}
          </Txt>
        ) : (
          // The one line Home has room for; the rest of the day, its meals and the week are one tap away.
          <Tap
            onPress={() => router.push({ pathname: '/insights', params: { date } })}
            scale={1}
            accessibilityRole="link"
            accessibilityHint={t('home.insightHint')}
            style={[styles.insight, styles.insightRow, { borderBottomColor: c.line }]}
          >
            <Txt variant="bodySmall" tone="ink2" style={styles.insightText}>
              {insightText(insight)}
            </Txt>
            <ChevronRight size={18} color={c.ink3} />
          </Tap>
        )
      ) : null}

      <CopyFromYesterday visible={copyOpen} date={date} onClose={() => setCopyOpen(false)} />
    </Screen>
  );
}

function CopyFromYesterday({ visible, date, onClose }: { visible: boolean; date: string; onClose: () => void }) {
  const { t } = useT();
  const yesterday = addDays(date, -1);
  const source = useDbQuery(() => repos.diary.getDay(yesterday), [yesterday, visible], ['entries']);
  const available = source.meals.filter((m) => m.entries.length > 0);
  const [selected, setSelected] = useState<MealType[] | null>(null);
  const chosen = selected ?? available.map((m) => m.type);

  const copy = () =>
    confirmPastDayEdit(date, () => {
      try {
        const ids = repos.diary.copyDay(yesterday, date, chosen);
        onClose();
        setSelected(null);
        toast(t('home.copyYesterdayDone', { count: ids.length }), {
          label: t('common.undo'),
          onPress: () => ids.forEach((id) => repos.diary.deleteEntry(id)),
        });
      } catch (e) {
        toastError(e);
      }
    });

  return (
    <Sheet visible={visible} onClose={onClose} title={t('home.copyYesterdayTitle')} subtitle={available.length ? t('home.copyYesterdayBody') : t('home.copyYesterdayEmpty')}>
      <View style={styles.sheetBody}>
        <View style={styles.chipWrap}>
          {available.map((m) => (
            <Chip
              key={m.type}
              label={`${t(`meals.${m.type}`)} · ${Math.round(m.totals.energyKcal ?? 0)} kcal`}
              selected={chosen.includes(m.type)}
              onPress={() => setSelected(chosen.includes(m.type) ? chosen.filter((x) => x !== m.type) : [...chosen, m.type])}
            />
          ))}
        </View>
        <Button label={t('common.copy')} onPress={copy} disabled={chosen.length === 0} size="lg" />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 24 },
  gutter: { marginHorizontal: 20 },
  hello: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 12, gap: 2 },
  hero: { flexDirection: 'row', gap: 16, paddingHorizontal: 20, height: 206 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginLeft: 4, marginRight: 12, overflow: 'hidden' },
  grid: { marginTop: 10 },
  // A ruled line of neutral observation after the day's content, not a card.
  insight: { marginHorizontal: 20, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  insightRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  insightText: { flex: 1 },
  more: { flexDirection: 'row', marginHorizontal: 20, marginTop: 16, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
  moreItem: { flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 8, paddingVertical: 8 },
  moreLabel: { flexShrink: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 12, marginHorizontal: 16 },
  action: { height: 66, alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 4, overflow: 'hidden' },
  actionLabel: { lineHeight: 14 },
  mealsTitle: { marginTop: 4 },
  sheetBody: { paddingHorizontal: 20, paddingBottom: 8, gap: 16 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
