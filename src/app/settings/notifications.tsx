import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { t as translate, useT } from '@/i18n';
import { MAX_WATER_REMINDERS, rescheduleAll } from '@/services/notifications';
import { useAppStore, useSettings } from '@/stores/app';
import { toast, toastError } from '@/stores/toast';
import type { MealType, NotificationPreferences } from '@/types/domain';
import { isValidTimeKey } from '@/utils/date';
import { Button, Chip, ChipRow, Field, Notice, Screen, SectionTitle, ToggleRow, TopBar, Txt } from '@/components/ui';

const MEALS: MealType[] = ['breakfast', 'lunch', 'afternoon_snack', 'dinner'];

export default function NotificationsScreen() {
  const { t, dict } = useT();
  const settings = useSettings();
  const update = useAppStore((s) => s.updateSettings);
  const [prefs, setPrefs] = useState<NotificationPreferences>(settings.notifications);
  const [denied, setDenied] = useState(false);
  const [saving, setSaving] = useState(false);

  const timesValid =
    Object.values(prefs.mealReminders.times).every((v) => !v || isValidTimeKey(v)) &&
    isValidTimeKey(prefs.water.from) &&
    isValidTimeKey(prefs.water.to) &&
    isValidTimeKey(prefs.weight.time) &&
    isValidTimeKey(prefs.dailySummary.time);

  const save = async () => {
    setSaving(true);
    try {
      update({ notifications: prefs });
      const count = await rescheduleAll(prefs, {
        meal: (m) => ({ title: translate('notifications.content.mealTitle', { meal: translate(`meals.${m}`) }), body: translate('notifications.content.mealBody') }),
        water: { title: translate('notifications.content.waterTitle'), body: translate('notifications.content.waterBody') },
        weight: { title: translate('notifications.content.weightTitle'), body: translate('notifications.content.weightBody') },
        summary: { title: translate('notifications.content.summaryTitle'), body: translate('notifications.content.summaryBody') },
      });
      setDenied(count < 0);
      if (count >= 0) toast(t('notifications.scheduled', { count }));
    } catch (e) {
      toastError(e);
    } finally {
      setSaving(false);
    }
  };

  const set = (patch: Partial<NotificationPreferences>) => setPrefs((p) => ({ ...p, ...patch }));

  return (
    <Screen header={<TopBar title={t('notifications.title')} />} footer={<Button label={t('common.save')} size="lg" onPress={save} loading={saving} disabled={!timesValid} />}>
      <Txt variant="body" tone="ink2" style={styles.gutter}>
        {t('notifications.help')}
      </Txt>
      {denied ? <Notice tone="warning" text={t('notifications.denied')} style={styles.notice} /> : null}

      <SectionTitle title={t('notifications.meals')} />
      <ToggleRow label={t('notifications.meals')} value={prefs.mealReminders.enabled} onChange={(enabled) => set({ mealReminders: { ...prefs.mealReminders, enabled } })} />
      {prefs.mealReminders.enabled ? (
        <View style={[styles.gutter, styles.grid]}>
          {MEALS.map((m) => {
            const v = prefs.mealReminders.times[m] ?? '';
            return (
              <Field
                key={m}
                label={t(`meals.${m}`)}
                value={v}
                placeholder="—"
                onChangeText={(time) => set({ mealReminders: { ...prefs.mealReminders, times: { ...prefs.mealReminders.times, [m]: time || undefined } } })}
                keyboardType="numbers-and-punctuation"
                maxLength={5}
                error={v && !isValidTimeKey(v) ? 'HH:MM' : null}
                style={styles.half}
              />
            );
          })}
        </View>
      ) : null}

      <SectionTitle title={t('notifications.water')} />
      <ToggleRow label={t('notifications.water')} value={prefs.water.enabled} onChange={(enabled) => set({ water: { ...prefs.water, enabled } })} />
      {prefs.water.enabled ? (
        <>
          <Txt variant="label" tone="ink2" style={styles.gutter}>
            {t('notifications.waterEvery')}
          </Txt>
          <ChipRow>
            {[60, 90, 120, 180].map((m) => (
              <Chip key={m} label={t('notifications.everyHours', { value: String(m / 60).replace('.', ',') })} selected={prefs.water.everyMinutes === m} onPress={() => set({ water: { ...prefs.water, everyMinutes: m } })} />
            ))}
          </ChipRow>
          <View style={[styles.gutter, styles.grid]}>
            <Field label={t('notifications.waterFrom')} value={prefs.water.from} onChangeText={(from) => set({ water: { ...prefs.water, from } })} maxLength={5} keyboardType="numbers-and-punctuation" style={styles.half} error={isValidTimeKey(prefs.water.from) ? null : 'HH:MM'} />
            <Field label={t('notifications.waterTo')} value={prefs.water.to} onChangeText={(to) => set({ water: { ...prefs.water, to } })} maxLength={5} keyboardType="numbers-and-punctuation" style={styles.half} error={isValidTimeKey(prefs.water.to) ? null : 'HH:MM'} />
          </View>
          <Txt variant="caption" tone="ink3" style={[styles.gutter, styles.mt]}>
            {t('notifications.waterCap', { value: MAX_WATER_REMINDERS })}
          </Txt>
        </>
      ) : null}

      <SectionTitle title={t('notifications.weight')} />
      <ToggleRow label={t('notifications.weight')} value={prefs.weight.enabled} onChange={(enabled) => set({ weight: { ...prefs.weight, enabled } })} />
      {prefs.weight.enabled ? (
        <>
          <ChipRow>
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <Chip key={d} label={dict.notifications.weekdays[d].slice(0, 3)} selected={prefs.weight.weekday === d} onPress={() => set({ weight: { ...prefs.weight, weekday: d } })} />
            ))}
          </ChipRow>
          <View style={styles.gutter}>
            <Field label={t('common.time')} value={prefs.weight.time} onChangeText={(time) => set({ weight: { ...prefs.weight, time } })} maxLength={5} keyboardType="numbers-and-punctuation" style={styles.half} error={isValidTimeKey(prefs.weight.time) ? null : 'HH:MM'} />
          </View>
        </>
      ) : null}

      <SectionTitle title={t('notifications.summary')} />
      <ToggleRow label={t('notifications.summary')} value={prefs.dailySummary.enabled} onChange={(enabled) => set({ dailySummary: { ...prefs.dailySummary, enabled } })} />
      {prefs.dailySummary.enabled ? (
        <View style={styles.gutter}>
          <Field label={t('common.time')} value={prefs.dailySummary.time} onChangeText={(time) => set({ dailySummary: { ...prefs.dailySummary, time } })} maxLength={5} keyboardType="numbers-and-punctuation" style={styles.half} error={isValidTimeKey(prefs.dailySummary.time) ? null : 'HH:MM'} />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  gutter: { paddingHorizontal: 20 },
  notice: { marginHorizontal: 20, marginTop: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  half: { width: '47%', flexGrow: 1 },
  mt: { marginTop: 8 },
});
