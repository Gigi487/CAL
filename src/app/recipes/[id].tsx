import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { ImagePlus, Plus, Trash2, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { repos } from '@/database/client';
import type { IngredientInput } from '@/database/repositories';
import { portionContextOf } from '@/database/mappers';
import { useFormat } from '@/hooks/useFormat';
import { useT } from '@/i18n';
import { storePhoto } from '@/services/images';
import { defaultPortion } from '@/services/nutrition/portions';
import { useAppStore } from '@/stores/app';
import { confirmPastDayEdit } from '@/stores/past-day';
import { toast, toastError } from '@/stores/toast';
import { useTheme } from '@/theme';
import { todayKey } from '@/utils/date';
import { Button, ConfirmDialog, Field, IconButton, NumberField, Screen, SectionTitle, Sheet, Tap, TopBar, Txt } from '@/components/ui';
import { NutrientTable } from '@/components/nutrition/NutrientTable';
import { FoodSearchSheet } from '@/components/food/FoodSearchSheet';
import { PortionPicker } from '@/components/food/PortionPicker';
import { MealPicker, mealForNow } from '@/components/meals/MealParts';

type Row = IngredientInput & { key: string };

export default function RecipeEditorScreen() {
  const { c, radius } = useTheme();
  const { t } = useT();
  const { num, unitLabel } = useFormat();
  const { id } = useLocalSearchParams<{ id: string }>();
  const existing = id !== 'new' ? repos.recipes.get(id) : null;
  const [name, setName] = useState(existing?.name ?? '');
  const [servings, setServings] = useState<number | null>(existing?.servings ?? 2);
  const [finalWeight, setFinalWeight] = useState<number | null>(existing?.finalWeightG ?? null);
  const [method, setMethod] = useState(existing?.instructions ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [photo, setPhoto] = useState<string | null>(existing?.photoUri ?? null);
  const [rows, setRows] = useState<Row[]>(existing?.ingredients.map((i) => ({ ...i, key: i.id })) ?? []);
  const [picking, setPicking] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [logMeal, setLogMeal] = useState(mealForNow());
  const [logServings, setLogServings] = useState<number | null>(1);

  const input = { name, servings: servings ?? 1, finalWeightG: finalWeight, instructions: method || null, notes: notes || null, photoUri: photo, ingredients: rows };
  const preview = useMemo(() => repos.recipes.preview(input), [rows, servings, finalWeight]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = (): string | null => {
    try {
      const recipeId = repos.recipes.save(input, existing?.id);
      toast(t('recipes.saved'));
      return recipeId;
    } catch (e) {
      toastError(e);
      return null;
    }
  };

  const logServing = () => {
    const date = useAppStore.getState().selectedDate ?? todayKey();
    confirmPastDayEdit(date, () => {
      const recipeId = save();
      if (!recipeId || !logServings) return;
      const detail = repos.recipes.get(recipeId);
      const food = detail?.foodId ? repos.foods.getById(detail.foodId) : null;
      if (!food) return;
      const entryId = repos.diary.addEntry({
        date,
        mealType: logMeal,
        foodId: food.id,
        recipeId,
        name: food.name,
        amount: logServings,
        unit: 'serving',
        per100: food.nutrients,
        basis: '100g',
        portionContext: portionContextOf(food),
        dataSource: 'calculated',
        valueSources: food.valueSources,
      });
      setLogOpen(false);
      router.dismissTo('/');
      toast(t('review.added', { meal: t(`meals.${logMeal}`) }), { label: t('common.undo'), onPress: () => repos.diary.deleteEntry(entryId) });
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

  const editingRow = editing != null ? rows[editing] : null;
  const canSave = name.trim().length > 0 && rows.length > 0 && (servings ?? 0) > 0;

  return (
    <Screen
      header={
        <TopBar
          title={existing ? t('recipes.edit') : t('recipes.new')}
          actions={existing ? [{ icon: Trash2, label: t('common.delete'), onPress: () => setConfirmDelete(true) }] : []}
        />
      }
      footer={
        <View style={styles.footer}>
          <Button label={t('recipes.log')} variant="tonal" onPress={() => setLogOpen(true)} disabled={!canSave} style={styles.flex} />
          <Button label={t('common.save')} onPress={() => save() && router.back()} disabled={!canSave} style={styles.flex} />
        </View>
      }
    >
      <View style={styles.gutter}>
        <Field label={t('recipes.name')} value={name} onChangeText={setName} maxLength={100} />
        <View style={styles.row}>
          <NumberField label={t('recipes.servings')} value={servings} onChange={setServings} decimals={1} max={100} style={styles.flex} />
          <NumberField label={t('recipes.finalWeight')} value={finalWeight} onChange={setFinalWeight} decimals={0} max={20000} suffix="g" style={styles.flex} />
        </View>
        <Txt variant="caption" tone="ink2" style={styles.mt6}>
          {t('recipes.finalWeightHelp')}
        </Txt>
      </View>

      <SectionTitle title={t('recipes.ingredients')} action={{ label: t('recipes.addIngredient'), onPress: () => setPicking(true) }} />
      {rows.map((r, i) => (
        <View key={r.key} style={[styles.ingredient, { borderBottomColor: c.lineSoft }]}>
          <Tap onPress={() => setEditing(i)} scale={1} ripple={false} style={styles.flex} accessibilityLabel={`${r.name}, ${num(r.amount, 2)} ${unitLabel(r.unit, r.amount, r.portionContext.servingLabel)}`}>
            <Txt variant="bodyStrong" numberOfLines={1}>
              {r.name}
            </Txt>
            <Txt variant="bodySmall" tone="ink2" tabular>
              {`${num(r.amount, 2)} ${unitLabel(r.unit, r.amount, r.portionContext.servingLabel)} · ${num(r.per100.energyKcal)} kcal / 100 ${r.basis === '100ml' ? 'ml' : 'g'}`}
            </Txt>
          </Tap>
          <IconButton icon={X} label={t('review.removeIngredient')} color={c.ink2} onPress={() => setRows((list) => list.filter((_, j) => j !== i))} />
        </View>
      ))}
      <Button label={t('recipes.addIngredient')} variant="outlined" icon={Plus} onPress={() => setPicking(true)} style={styles.addBtn} />
      {preview.rawWeightG > 0 ? (
        <Txt variant="caption" tone="ink2" style={[styles.gutter, styles.mt6]}>
          {t('recipes.rawWeight', { value: num(preview.rawWeightG) })}
        </Txt>
      ) : null}

      {rows.length > 0 ? (
        <>
          <SectionTitle title={t('recipes.perServing')} />
          <View style={styles.gutter}>
            <NutrientTable values={preview.perServing} defaultSource="calculated" header={t('recipes.perServing')} second={{ header: t('recipes.per100'), values: preview.per100g }} />
            <Txt variant="bodySmall" tone="ink2" tabular style={styles.mt6}>
              {`${t('recipes.total')}: ${num(preview.total.energyKcal)} kcal · P ${num(preview.total.protein)} g · C ${num(preview.total.carbs)} g · G ${num(preview.total.fat)} g · ${t('nutrients.fiber')} ${num(preview.total.fiber, 1)} g`}
            </Txt>
          </View>
        </>
      ) : null}

      <SectionTitle title={t('recipes.method')} />
      <View style={styles.gutter}>
        <Field value={method} onChangeText={setMethod} multiline maxLength={6000} accessibilityLabel={t('recipes.method')} />
        <Field label={t('common.notes')} value={notes} onChangeText={setNotes} style={styles.mt} maxLength={1000} />
        {photo ? (
          <>
            <Image source={{ uri: photo }} style={[styles.photo, { borderRadius: radius.lg }]} resizeMode="cover" />
            <Button label={t('common.removePhoto')} variant="text" onPress={() => setPhoto(null)} style={styles.alignStart} />
          </>
        ) : (
          <Button label={t('common.addPhoto')} variant="outlined" icon={ImagePlus} onPress={pickPhoto} style={[styles.alignStart, styles.mt]} />
        )}
      </View>

      <FoodSearchSheet
        visible={picking}
        title={t('recipes.addIngredient')}
        onClose={() => setPicking(false)}
        onPick={(food) => {
          setPicking(false);
          const ctx = portionContextOf(food);
          const p = defaultPortion(ctx);
          setRows((list) => [...list, { key: `${food.id}-${Date.now()}`, foodId: food.id, name: food.name, amount: p.amount, unit: p.unit, per100: food.nutrients, basis: food.basis, portionContext: ctx }]);
          setEditing(rows.length);
        }}
      />
      <Sheet visible={editingRow != null} onClose={() => setEditing(null)} title={editingRow?.name}>
        {editingRow ? (
          <View style={styles.sheet}>
            <PortionPicker
              ctx={editingRow.portionContext}
              amount={editingRow.amount}
              unit={editingRow.unit}
              onChange={(a, u) => setRows((list) => list.map((x, j) => (j === editing ? { ...x, amount: a ?? 0, unit: u } : x)))}
            />
            <Button label={t('common.done')} onPress={() => setEditing(null)} size="lg" />
          </View>
        ) : null}
      </Sheet>
      <Sheet visible={logOpen} onClose={() => setLogOpen(false)} title={t('recipes.log')}>
        <View style={styles.sheet}>
          <NumberField value={logServings} onChange={setLogServings} stepper step={0.5} decimals={2} max={20} suffix={t('units.servings')} />
          <MealPicker value={logMeal} onChange={setLogMeal} inset={0} />
          <Button label={t('review.addToDiary')} size="lg" onPress={logServing} disabled={!logServings} />
        </View>
      </Sheet>
      <ConfirmDialog
        visible={confirmDelete}
        title={t('recipes.deleteConfirm', { name })}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          if (existing) repos.recipes.delete(existing.id);
          router.back();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  gutter: { paddingHorizontal: 20 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 12, marginTop: 12 },
  mt: { marginTop: 12 },
  mt6: { marginTop: 6 },
  ingredient: { flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 8, minHeight: 60, borderBottomWidth: StyleSheet.hairlineWidth },
  addBtn: { alignSelf: 'flex-start', marginHorizontal: 20, marginTop: 12 },
  photo: { width: '100%', height: 180, marginTop: 12 },
  alignStart: { alignSelf: 'flex-start' },
  footer: { flexDirection: 'row', gap: 12 },
  sheet: { paddingHorizontal: 20, gap: 16 },
});
