import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { Copy, ImagePlus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { repos } from '@/database/client';
import { useEntry } from '@/hooks/useData';
import { useFormat } from '@/hooks/useFormat';
import { useT } from '@/i18n';
import { storePhoto, deletePhoto } from '@/services/images';
import { computePortion } from '@/services/nutrition/portions';
import { confirmPastDayEdit } from '@/stores/past-day';
import { toast, toastError } from '@/stores/toast';
import { useTheme } from '@/theme';
import type { EntrySource, MealType, NutrientKey, NutrientValues, PortionUnit, ValueSources } from '@/types/domain';
import { isValidTimeKey } from '@/utils/date';
import { Button, EmptyState, Field, Screen, SectionTitle, ToggleRow, TopBar, Txt } from '@/components/ui';
import { NutrientTable, ProvenanceLegend } from '@/components/nutrition/NutrientTable';
import { PortionPicker } from '@/components/food/PortionPicker';
import { MealPicker } from '@/components/meals/MealParts';
import { deleteEntryWithUndo } from '@/components/meals/EntryActions';

export default function EntryScreen() {
  const { radius } = useTheme();
  const { t } = useT();
  const { num } = useFormat();
  const { id } = useLocalSearchParams<{ id: string }>();
  const entry = useEntry(id);
  const [name, setName] = useState(entry?.name ?? '');
  const [amount, setAmount] = useState<number | null>(entry?.amount ?? null);
  const [unit, setUnit] = useState<PortionUnit>(entry?.unit ?? 'g');
  const [meal, setMeal] = useState<MealType>(entry?.mealType ?? 'lunch');
  const [time, setTime] = useState(entry?.time ?? '');
  const [notes, setNotes] = useState(entry?.notes ?? '');
  const [editValues, setEditValues] = useState(entry?.dataSource === 'quick_add');
  const [per100, setPer100] = useState<NutrientValues>(entry?.per100 ?? {});
  const [sources, setSources] = useState<ValueSources>(entry?.valueSources ?? {});
  const [photo, setPhoto] = useState<string | null>(entry?.photoUri ?? null);

  if (!entry) {
    return (
      <Screen header={<TopBar title={t('entry.title')} />}>
        <EmptyState title={t('food.notFound')} action={{ label: t('common.back'), onPress: () => router.back() }} />
      </Screen>
    );
  }

  const isQuick = entry.dataSource === 'quick_add';
  const unitLabel = entry.basis === '100ml' ? 'ml' : 'g';
  const portion = amount ? computePortion(per100, amount, unit, entry.portionContext) : null;
  const timeInvalid = time.trim() !== '' && !isValidTimeKey(time.trim());

  const save = () => {
    if (timeInvalid) return;
    confirmPastDayEdit(entry.date, () => {
      try {
        repos.diary.updateEntry(entry.id, {
          name,
          amount: isQuick ? entry.amount : (amount ?? entry.amount),
          unit: isQuick ? entry.unit : unit,
          per100: editValues ? per100 : undefined,
          valueSources: editValues ? sources : undefined,
          time: time.trim() || null,
          notes: notes.trim() || null,
          photoUri: photo,
        });
        if (meal !== entry.mealType) repos.diary.moveEntry(entry.id, entry.date, meal);
        if (entry.photoUri && entry.photoUri !== photo) deletePhoto(entry.photoUri);
        router.back();
      } catch (e) {
        toastError(e);
      }
    });
  };

  const pickPhoto = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
      if (!res.canceled && res.assets[0]) setPhoto(await storePhoto(res.assets[0].uri));
    } catch (e) {
      toastError(e);
    }
  };

  const setValue = (key: NutrientKey, value: number | null) => {
    setPer100((p) => ({ ...p, [key]: value }));
    setSources((s) => ({ ...s, [key]: 'manual' }));
  };

  return (
    <Screen
      header={
        <TopBar
          title={entry.name}
          subtitle={t(`meals.${entry.mealType}`)}
          actions={[
            {
              icon: Copy,
              label: t('common.duplicate'),
              onPress: () =>
                confirmPastDayEdit(entry.date, () => {
                  repos.diary.duplicateEntry(entry.id);
                  toast(t('entry.duplicated', { meal: t(`meals.${entry.mealType}`) }));
                }),
            },
            {
              icon: Trash2,
              label: t('common.delete'),
              onPress: () =>
                confirmPastDayEdit(entry.date, () => {
                  router.back();
                  deleteEntryWithUndo(entry, t('diary.entryDeleted', { name: entry.name }), t('common.undo'));
                }),
            },
          ]}
        />
      }
      footer={<Button label={t('common.save')} size="lg" onPress={save} disabled={timeInvalid || (!isQuick && !amount)} />}
    >
      <View style={styles.gutter}>
        <Field label={t('common.name')} value={name} onChangeText={setName} maxLength={120} />
      </View>

      {!isQuick ? (
        <>
          <SectionTitle title={t('common.quantity')} />
          <View style={styles.gutter}>
            <PortionPicker ctx={entry.portionContext} amount={amount} unit={unit} onChange={(a, u) => { setAmount(a); setUnit(u); }} />
          </View>
        </>
      ) : null}

      <SectionTitle title={t('entry.moveTo')} />
      <MealPicker value={meal} onChange={setMeal} />

      <View style={[styles.gutter, styles.row]}>
        <Field label={t('common.time')} value={time} onChangeText={setTime} placeholder="13:30" keyboardType="numbers-and-punctuation" maxLength={5} error={timeInvalid ? 'HH:MM' : null} style={styles.time} />
        <Field label={t('common.notes')} value={notes} onChangeText={setNotes} style={styles.flex} maxLength={500} />
      </View>

      <SectionTitle title={t('entry.valuesAtLogging')} />
      <View style={styles.gutter}>
        {!isQuick ? <ToggleRow label={t('entry.editValues', { unit: unitLabel })} value={editValues} onChange={setEditValues} /> : null}
        <NutrientTable
          values={isQuick ? per100 : per100}
          sources={sources}
          defaultSource={entry.dataSource as EntrySource}
          header={isQuick ? t('sources.quick_add') : t('food.per100', { unit: unitLabel })}
          second={!isQuick && portion ? { header: `${num(portion.baseQuantity)} ${unitLabel}`, values: portion.nutrients } : undefined}
          editable={editValues}
          onChange={setValue}
        />
        <ProvenanceLegend sources={[entry.dataSource, ...(Object.values(sources) as EntrySource[])]} style={styles.mt} />
        <Txt variant="caption" tone="ink3" style={styles.mt}>
          {t('entry.snapshotNote')}
        </Txt>
      </View>

      <SectionTitle title={t('common.photo')} />
      <View style={styles.gutter}>
        {photo ? (
          <>
            <Image source={{ uri: photo }} style={[styles.photo, { borderRadius: radius.lg }]} resizeMode="cover" />
            <Button label={t('common.removePhoto')} variant="text" onPress={() => setPhoto(null)} style={styles.alignStart} />
          </>
        ) : (
          <Button label={t('common.addPhoto')} variant="outlined" icon={ImagePlus} onPress={pickPhoto} style={styles.alignStart} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  gutter: { paddingHorizontal: 20 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 12, marginTop: 12 },
  time: { width: 110 },
  mt: { marginTop: 10 },
  photo: { width: '100%', height: 200 },
  alignStart: { alignSelf: 'flex-start', marginTop: 8 },
});
