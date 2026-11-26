import { GlassWater, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { repos } from '@/database/client';
import { useGoals, useWaterEntries } from '@/hooks/useData';
import { useFormat } from '@/hooks/useFormat';
import { useT } from '@/i18n';
import { goalProgress } from '@/services/nutrition/calc';
import { useAppStore } from '@/stores/app';
import { confirmPastDayEdit } from '@/stores/past-day';
import { toast, toastError } from '@/stores/toast';
import { useTheme } from '@/theme';
import type { WaterEntry } from '@/types/domain';
import { timeKey, todayKey } from '@/utils/date';
import { Button, EmptyState, IconButton, ListRow, NumberField, Rail, Screen, SectionTitle, Sheet, Tap, TopBar, Txt } from '@/components/ui';

const PRESETS = [250, 330, 500, 750, 1000];

export default function WaterScreen() {
  const { c, radius } = useTheme();
  const { t } = useT();
  const { num, fullDate } = useFormat();
  const date = useAppStore((s) => s.selectedDate);
  const entries = useWaterEntries(date);
  const goals = useGoals(date);
  const total = entries.reduce((a, e) => a + e.amountMl, 0);
  const p = goalProgress(total, goals.waterMl);
  const [custom, setCustom] = useState<number | null>(null);
  const [editing, setEditing] = useState<WaterEntry | null>(null);
  const [editValue, setEditValue] = useState<number | null>(null);

  const add = (ml: number) =>
    confirmPastDayEdit(date, () => {
      try {
        const id = repos.water.add(date, ml, date === todayKey() ? timeKey() : null);
        toast(t('water.added', { value: ml }), { label: t('common.undo'), onPress: () => repos.water.delete(id) });
      } catch (e) {
        toastError(e);
      }
    });

  const remove = (e: WaterEntry) =>
    confirmPastDayEdit(e.date, () => {
      const removed = repos.water.delete(e.id);
      if (removed) toast(t('water.removed', { value: removed.amountMl }), { label: t('common.undo'), onPress: () => repos.water.add(removed.date, removed.amountMl, removed.time) });
    });

  return (
    <Screen header={<TopBar title={t('water.title')} subtitle={fullDate(date)} />}>
      <View style={[styles.plate, { backgroundColor: c.plateBg, borderRadius: radius.xl }]} accessible accessibilityLabel={`${num(total)} ml, ${t('water.percent', { value: p.percent })}`}>
        <Txt variant="display" color={c.plateInk} tabular>
          {num(total / 1000, 2)}
          <Txt variant="titleLarge" color={c.plateInk}>
            {' l'}
          </Txt>
        </Txt>
        <Txt variant="bodyStrong" color={c.plateInk2}>
          {t('water.goal', { value: `${num(goals.waterMl / 1000, 1)} l` })} · {t('water.percent', { value: p.percent })}
        </Txt>
        <Rail ratio={p.ratio} color={c.acqua} track={c.plateLine} height={10} style={styles.rail} />
      </View>

      <View style={styles.presets}>
        {PRESETS.map((ml) => (
          <View key={ml} style={styles.presetCell}>
            <Tap onPress={() => add(ml)} haptic="light" style={[styles.preset, { backgroundColor: c.surface1, borderRadius: radius.lg }]} accessibilityLabel={t('water.added', { value: ml })}>
              <GlassWater size={22} color={c.acqua} strokeWidth={1.9} />
              <Txt variant="label" tabular>
                {ml >= 1000 ? '1 l' : `${ml} ml`}
              </Txt>
            </Tap>
          </View>
        ))}
      </View>

      <View style={[styles.gutter, styles.custom]}>
        <NumberField label={t('water.custom')} value={custom} onChange={setCustom} decimals={0} max={5000} suffix="ml" style={styles.flex} />
        <Button label={t('common.add')} variant="tonal" onPress={() => custom && add(custom)} disabled={!custom} style={styles.customBtn} />
      </View>

      <SectionTitle title={t('water.log')} />
      {entries.length === 0 ? <EmptyState icon={GlassWater} title={t('water.empty')} /> : null}
      {[...entries].reverse().map((e) => (
        <ListRow
          key={e.id}
          title={`${num(e.amountMl)} ml`}
          subtitle={e.time}
          onPress={() => {
            setEditing(e);
            setEditValue(e.amountMl);
          }}
          trailing={<IconButton icon={Trash2} label={t('common.delete')} color={c.ink2} onPress={() => remove(e)} />}
        />
      ))}

      <Sheet visible={editing != null} onClose={() => setEditing(null)} title={t('common.edit')}>
        <View style={styles.sheet}>
          <NumberField value={editValue} onChange={setEditValue} decimals={0} max={5000} suffix="ml" stepper step={50} />
          <Button
            label={t('common.save')}
            size="lg"
            disabled={!editValue}
            onPress={() => {
              const target = editing;
              const value = editValue;
              if (!target || !value) {
                setEditing(null);
                return;
              }
              confirmPastDayEdit(target.date, () => {
                try {
                  repos.water.update(target.id, value);
                  setEditing(null);
                } catch (err) {
                  toastError(err);
                }
              });
            }}
          />
        </View>
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  gutter: { paddingHorizontal: 20 },
  flex: { flex: 1 },
  plate: { marginHorizontal: 20, padding: 20, gap: 6 },
  rail: { marginTop: 12 },
  presets: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16, marginTop: 16 },
  presetCell: { width: '20%', padding: 4 },
  preset: { height: 76, alignItems: 'center', justifyContent: 'center', gap: 6, overflow: 'hidden' },
  custom: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginTop: 12 },
  customBtn: { height: 52 },
  sheet: { paddingHorizontal: 20, gap: 16 },
});
