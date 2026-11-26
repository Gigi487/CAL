import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { BookmarkPlus, CalendarDays, Copy, ImagePlus, MessageCircle, Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { repos } from '@/database/client';
import { useDay, useGoals } from '@/hooks/useData';
import { useFormat } from '@/hooks/useFormat';
import { useT } from '@/i18n';
import { analyzeMeal } from '@/services/ai/tasks';
import type { MealAnalysis } from '@/services/ai/schemas';
import { deletePhoto, storePhoto } from '@/services/images';
import { confirmPastDayEdit } from '@/stores/past-day';
import { toast, toastError } from '@/stores/toast';
import { useTheme } from '@/theme';
import { MEAL_TYPES, type MealEntry, type MealType } from '@/types/domain';
import { isValidTimeKey } from '@/utils/date';
import { Button, Card, ConfirmDialog, EmptyState, Field, ListRow, Notice, Screen, SectionTitle, Sheet, Skeleton, Tap, TopBar, Txt } from '@/components/ui';
import { NutrientTable } from '@/components/nutrition/NutrientTable';
import { MacroBand } from '@/components/nutrition/Summary';
import { EntryRow, MealPicker } from '@/components/meals/MealParts';
import { EntryActionsSheet } from '@/components/meals/EntryActions';
import { CalendarSheet } from '@/components/meals/DayNavigator';
import { usePastDayWarning } from '@/components/meals/PastDayConfirm';

function ScaleRow({ label, value, onChange }: { label: string; value: number | null; onChange: (v: number | null) => void }) {
  const { c, radius } = useTheme();
  const { t } = useT();
  return (
    <View style={styles.scale}>
      <Txt variant="bodyStrong" style={styles.scaleLabel}>
        {label}
      </Txt>
      <View style={styles.scaleDots} accessibilityRole="radiogroup" accessibilityLabel={label}>
        {[1, 2, 3, 4, 5].map((n) => {
          const selected = value === n;
          return (
            <Tap
              key={n}
              onPress={() => onChange(selected ? null : n)}
              haptic="selection"
              scale={0.9}
              ripple={false}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={`${n}${n === 1 || n === 3 || n === 5 ? ` (${t(`meal.scale.${n}`)})` : ''}`}
              style={[styles.dot, { borderRadius: radius.pill, backgroundColor: selected ? c.semola : c.surface2 }]}
            >
              <Txt variant="label" color={selected ? c.onAccent : c.ink2}>
                {n}
              </Txt>
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

export default function MealScreen() {
  const { radius } = useTheme();
  const { t, lang } = useT();
  const { energy, fullDate, shortDate } = useFormat();
  const params = useLocalSearchParams<{ date: string; type: MealType }>();
  const date = params.date;
  const type: MealType = MEAL_TYPES.includes(params.type) ? params.type : 'other';
  const day = useDay(date);
  const goals = useGoals(date);
  const meal = day.meals.find((m) => m.type === type)!;
  const meta = meal.meal;
  const [time, setTime] = useState(meta?.time ?? '');
  const [notes, setNotes] = useState(meta?.notes ?? '');
  const [actionEntry, setActionEntry] = useState<MealEntry | null>(null);
  const [copyTarget, setCopyTarget] = useState<{ step: 'day' | 'meal'; date: string } | null>(null);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [analysis, setAnalysis] = useState<{ loading: boolean; data: MealAnalysis | null; error: string | null } | null>(null);
  const name = t(`meals.${type}`);
  const e = energy(meal.totals.energyKcal);

  const pastDayWarning = usePastDayWarning(date);

  /** `onCancel` restores what the screen shows when a change to a past day is declined. */
  const patch = (p: Parameters<typeof repos.diary.updateMealMeta>[2], onCancel?: () => void) =>
    confirmPastDayEdit(
      date,
      () => {
        try {
          repos.diary.updateMealMeta(date, type, p);
        } catch (err) {
          toastError(err);
        }
      },
      onCancel,
    );

  const saveTime = () => {
    const next = time.trim() || null;
    if (next != null && !isValidTimeKey(next)) return;
    if (next === (meta?.time ?? null)) return;
    patch({ time: next }, () => setTime(meta?.time ?? ''));
  };

  const saveNotes = () => {
    const next = notes.trim() || null;
    if (next === (meta?.notes ?? null)) return;
    patch({ notes: next }, () => setNotes(meta?.notes ?? ''));
  };

  // Copying writes to the target day only; the meal it comes from is left as it is.
  const copyTo = (targetDate: string, targetType: MealType) =>
    confirmPastDayEdit(targetDate, () => {
      try {
        const ids = repos.diary.copyMeal({ date, type }, { date: targetDate, type: targetType });
        toast(t('diary.copied', { count: ids.length }), { label: t('common.undo'), onPress: () => ids.forEach((i) => repos.diary.deleteEntry(i)) });
      } catch (err) {
        toastError(err);
      }
    });

  const runAnalysis = async () => {
    setAnalysis({ loading: true, data: null, error: null });
    try {
      const { data } = await analyzeMeal({
        mealName: name,
        lang,
        entries: meal.entries.map((x) => ({ name: x.name, grams: Math.round(x.baseQuantity), kcal: x.nutrients.energyKcal ?? null, protein: x.nutrients.protein ?? null, carbs: x.nutrients.carbs ?? null, fat: x.nutrients.fat ?? null, fiber: x.nutrients.fiber ?? null })),
        goalsText: `${goals.calories} kcal, P ${goals.protein} g, C ${goals.carbs} g, F ${goals.fat} g, fibre ${goals.fiber} g`,
      });
      setAnalysis({ loading: false, data, error: null });
    } catch (err) {
      const code = (err as { code?: string }).code ?? 'unknown';
      setAnalysis({ loading: false, data: null, error: t(`errors.${code}`) });
    }
  };

  const addPhoto = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
      if (!res.canceled && res.assets[0]) {
        const uri = await storePhoto(res.assets[0].uri);
        patch({ photoUri: uri }, () => deletePhoto(uri));
      }
    } catch (err) {
      toastError(err);
    }
  };

  return (
    <Screen
      header={<TopBar title={name} subtitle={fullDate(date)} actions={[{ icon: Plus, label: t('diary.addToMeal', { meal: name }), onPress: () => router.push({ pathname: '/add', params: { date, meal: type } }) }]} />}
    >
      {meal.entries.length === 0 ? (
        <EmptyState title={t('meal.empty')} action={{ label: t('diary.addToMeal', { meal: name }), onPress: () => router.push({ pathname: '/add', params: { date, meal: type } }) }} />
      ) : (
        <>
          <Card style={styles.summary}>
            <View style={styles.summaryRow}>
              <MacroBand values={meal.totals} width="55%" height={6} />
              <Txt variant="numeral" tabular>
                {e.value}
                <Txt variant="caption" tone="ink2">{` ${e.unit}`}</Txt>
              </Txt>
            </View>
          </Card>
          {meal.entries.map((entry) => (
            <EntryRow key={entry.id} entry={entry} onPress={() => router.push({ pathname: '/entry/[id]', params: { id: entry.id } })} onLongPress={() => setActionEntry(entry)} />
          ))}
          <SectionTitle title={t('meal.composition')} />
          <View style={styles.gutter}>
            <NutrientTable values={meal.totals} header={t('meal.composition')} />
          </View>
        </>
      )}

      <SectionTitle title={t('meal.timing')} />
      <View style={[styles.gutter, styles.row]}>
        <Field
          label={t('common.time')}
          value={time}
          onChangeText={setTime}
          onBlur={saveTime}
          placeholder="13:00"
          keyboardType="numbers-and-punctuation"
          maxLength={5}
          error={time.trim() && !isValidTimeKey(time.trim()) ? 'HH:MM' : null}
          style={styles.time}
        />
        <Field label={t('meal.notes')} value={notes} onChangeText={setNotes} onBlur={saveNotes} style={styles.flex} maxLength={500} />
      </View>

      <SectionTitle title={t('meal.rating')} />
      <Txt variant="bodySmall" tone="ink2" style={styles.help}>
        {t('meal.optionalHelp')}
      </Txt>
      <ScaleRow label={t('meal.rating')} value={meta?.rating ?? null} onChange={(v) => patch({ rating: v })} />
      <ScaleRow label={t('meal.hunger')} value={meta?.hungerBefore ?? null} onChange={(v) => patch({ hungerBefore: v })} />
      <ScaleRow label={t('meal.fullness')} value={meta?.fullnessAfter ?? null} onChange={(v) => patch({ fullnessAfter: v })} />

      <SectionTitle title={t('common.photo')} />
      <View style={styles.gutter}>
        {meta?.photoUri ? (
          <>
            <Image source={{ uri: meta.photoUri }} style={[styles.photo, { borderRadius: radius.lg }]} resizeMode="cover" />
            <Button label={t('common.removePhoto')} variant="text" onPress={() => patch({ photoUri: null })} style={styles.alignStart} />
          </>
        ) : (
          <Button label={t('common.addPhoto')} variant="outlined" icon={ImagePlus} onPress={addPhoto} style={styles.alignStart} />
        )}
      </View>

      {meal.entries.length > 0 ? (
        <>
          <SectionTitle title={t('meal.analysisTitle')} />
          <View style={styles.gutter}>
            {analysis?.loading ? (
              <View style={styles.analysis}>
                <Skeleton height={16} />
                <Skeleton height={16} width="85%" />
                <Skeleton height={16} width="60%" />
              </View>
            ) : analysis?.data ? (
              <Card tone={2}>
                <Txt variant="body">{analysis.data.summary}</Txt>
                {analysis.data.observations.map((o) => (
                  <Txt key={o} variant="bodySmall" tone="ink2" style={styles.mt6}>
                    {`• ${o}`}
                  </Txt>
                ))}
              </Card>
            ) : analysis?.error ? (
              <Notice tone="error" text={analysis.error} />
            ) : null}
            <Button label={t('meal.analyze')} variant="tonal" icon={MessageCircle} onPress={runAnalysis} loading={analysis?.loading} style={styles.alignStart} />
          </View>

          <View style={styles.actions}>
            <ListRow icon={Copy} title={t('meal.duplicateMeal')} onPress={() => setCopyTarget({ step: 'meal', date })} />
            <ListRow icon={CalendarDays} title={t('meal.copyTo')} onPress={() => setCopyTarget({ step: 'day', date })} />
            <ListRow icon={BookmarkPlus} title={t('meal.saveTemplate')} onPress={() => { setTemplateName(name); setTemplateOpen(true); }} />
            <ListRow icon={Trash2} title={t('meal.deleteMeal')} danger onPress={() => setConfirmDelete(true)} />
          </View>
        </>
      ) : null}

      <EntryActionsSheet entry={actionEntry} onClose={() => setActionEntry(null)} />
      <CalendarSheet
        visible={copyTarget?.step === 'day'}
        date={date}
        title={t('meal.copyTo')}
        onClose={() => setCopyTarget(null)}
        onPick={(d) => setCopyTarget({ step: 'meal', date: d })}
      />
      <Sheet visible={copyTarget?.step === 'meal'} onClose={() => setCopyTarget(null)} title={`${t('common.copy')} → ${copyTarget ? shortDate(copyTarget.date) : ''}`}>
        <MealPicker
          value={type}
          onChange={(m) => {
            const target = copyTarget;
            setCopyTarget(null);
            if (target) copyTo(target.date, m);
          }}
        />
      </Sheet>
      <Sheet visible={templateOpen} onClose={() => setTemplateOpen(false)} title={t('meal.saveTemplate')}>
        <View style={styles.sheetBody}>
          <Field label={t('meal.templateName')} value={templateName} onChangeText={setTemplateName} autoFocus maxLength={60} />
          <Button
            label={t('common.save')}
            size="lg"
            disabled={!templateName.trim()}
            onPress={() => {
              try {
                repos.templates.createFromMeal(templateName, date, type);
                setTemplateOpen(false);
                toast(t('meal.templateSaved', { name: templateName.trim() }));
              } catch (err) {
                toastError(err);
              }
            }}
          />
        </View>
      </Sheet>
      <ConfirmDialog
        visible={confirmDelete}
        title={t('meal.deleteMeal')}
        body={pastDayWarning ? `${t('meal.deleteMealBody')}\n\n${pastDayWarning}` : t('meal.deleteMealBody')}
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          const removed = repos.diary.deleteMeal(date, type);
          router.back();
          toast(t('diary.mealDeleted', { meal: name }), { label: t('common.undo'), onPress: () => removed.forEach((x) => repos.diary.restoreEntry(x)) });
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  gutter: { paddingHorizontal: 20 },
  flex: { flex: 1 },
  summary: { marginHorizontal: 20, marginBottom: 4 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  row: { flexDirection: 'row', gap: 12 },
  time: { width: 110 },
  help: { paddingHorizontal: 20, marginBottom: 4 },
  scale: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, minHeight: 56, gap: 12 },
  scaleLabel: { flex: 1 },
  scaleDots: { flexDirection: 'row', gap: 6 },
  dot: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  photo: { width: '100%', height: 200 },
  alignStart: { alignSelf: 'flex-start', marginTop: 8 },
  analysis: { gap: 8, marginBottom: 8 },
  mt6: { marginTop: 6 },
  actions: { marginTop: 16 },
  sheetBody: { paddingHorizontal: 20, gap: 16 },
});
