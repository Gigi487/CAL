import { router, useLocalSearchParams } from 'expo-router';
import { CalendarDays, Search } from 'lucide-react-native';
import { useDeferredValue, useMemo, useState } from 'react';
import { KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { repos } from '@/database/client';
import { useDbQuery } from '@/hooks/useDbQuery';
import { useFormat } from '@/hooks/useFormat';
import { useT } from '@/i18n';
import { buildFoodIndex, interpretMealText } from '@/services/meal-text';
import { useAppStore } from '@/stores/app';
import { confirmPastDayEdit } from '@/stores/past-day';
import { toast, toastError } from '@/stores/toast';
import { MEAL_TYPES, type Food, type MealType } from '@/types/domain';
import { addDays, isValidDateKey, timeKey, todayKey } from '@/utils/date';
import { Button, Chip, Field, Notice, Screen, SectionTitle, Tap, ToggleRow, TopBar, Txt } from '@/components/ui';
import { FoodSearchSheet } from '@/components/food/FoodSearchSheet';
import { CalendarSheet } from '@/components/meals/DayNavigator';
import { MealPicker, mealForNow } from '@/components/meals/MealParts';
import { defaultTemplateName, draftRows, entryFor, learnFrom, resolveMeal, rowKcal, templateItemsOf, textFoodName, textFoodOf, type RowEdit, type RuleWrite } from '@/features/write/draft';
import { WriteRow } from '@/features/write/WriteRow';

const EXAMPLES = ['write.examples.a', 'write.examples.b', 'write.examples.c'] as const;

/**
 * "Scrivi cosa hai mangiato" (MIGLIORAMENTI.txt, section 3). The sentence is read on
 * the phone at every keystroke (services/meal-text): one row per food to confirm,
 * meal and day preselected from the words. Values always come from the local
 * database; corrections become rules for that food (features/write/draft.ts).
 */
export default function WriteScreen() {
  const { t, lang } = useT();
  const { energy, dayLabel } = useFormat();
  const params = useLocalSearchParams<{ date?: string; meal?: string; text?: string }>();
  const [now] = useState(() => new Date());
  const initialDate = params.date && isValidDateKey(params.date) ? params.date : (useAppStore.getState().selectedDate ?? todayKey());
  const initialMeal: MealType = params.meal && (MEAL_TYPES as readonly string[]).includes(params.meal) ? (params.meal as MealType) : mealForNow(now);

  const [text, setText] = useState(params.text ?? '');
  const [pickedMeal, setPickedMeal] = useState<MealType | null>(null);
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [edits, setEdits] = useState<ReadonlyMap<string, RowEdit>>(new Map());
  const [searching, setSearching] = useState<{ id: string; query: string } | null>(null);
  const [saveTemplate, setSaveTemplate] = useState(false);
  const [templateName, setTemplateName] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const templates = useDbQuery(() => repos.templates.list(), [], ['templates']);
  const index = useDbQuery(
    () => buildFoodIndex(repos.foods.textFoods(), repos.templates.list().map((tp) => ({ id: tp.id, name: tp.name, mealType: (tp.mealType as MealType | null) ?? null }))),
    [],
    ['foods', 'templates'],
  );
  const rules = useDbQuery(() => repos.rules.load(), [], ['rules']);

  // Reading is synchronous and fast; deferring keeps typing smooth on slower phones.
  const sentence = useDeferredValue(text);
  const result = useMemo(() => interpretMealText(sentence, index, rules, now), [sentence, index, rules, now]);
  const rows = useMemo(() => draftRows(result, edits, rules), [result, edits, rules]);

  const sentenceMeal = resolveMeal(result.meal, result.time, now);
  const sentenceDate = result.dayOffset != null ? addDays(todayKey(), result.dayOffset) : null;
  const meal = pickedMeal ?? sentenceMeal ?? initialMeal;
  const date = pickedDate ?? sentenceDate ?? initialDate;
  const fromSentence = [pickedDate ? null : result.dayText, pickedMeal ? null : result.mealText].filter(Boolean).join(' ');

  const addable = rows.filter((r) => r.template || r.water || (r.food && r.amount > 0));
  const missing = rows.filter((r) => !r.food && !r.template && !r.water).length;
  const kcal = rows.reduce((a, r) => a + (r.template ? (templates.find((tp) => tp.id === r.template!.id)?.energyKcal ?? 0) : rowKcal(r)), 0);
  const anyEstimate = rows.some((r) => r.estimated && r.food);
  const suggestedName = defaultTemplateName(rows.filter((r) => r.food).map((r) => textFoodName(r.food!, lang)));

  const edit = (id: string, change: RowEdit | null) =>
    setEdits((prev) => {
      const next = new Map(prev);
      if (change == null) next.delete(id);
      else next.set(id, { ...prev.get(id), ...change });
      return next;
    });

  const pickFood = (food: Food) => {
    if (!searching) return;
    const known = index.byId.get(food.id)?.food ?? textFoodOf(food);
    // A new food resets the grams: they are worked out again for it.
    setEdits((prev) => new Map(prev).set(searching.id, { food: known }));
    setSearching(null);
  };

  const learn = (writes: RuleWrite[]) => {
    for (const w of writes) {
      if (w.kind === 'alias') repos.rules.setAlias(w.key, w.written, w.foodId);
      else if (w.kind === 'portion') repos.rules.setPortion(w.foodId, w.quantity);
      else if (w.kind === 'vague') repos.rules.setVague(w.vague, w.written, w.foodId, w.quantity);
      else repos.rules.setUnit(w.unit, w.written, w.foodId, w.quantity);
    }
  };

  const add = () => {
    if (addable.length === 0 || saving) return;
    confirmPastDayEdit(date, () => {
      setSaving(true);
      try {
        const time = result.time ?? (date === todayKey() ? timeKey() : null);
        const entries = rows.flatMap((r) => {
          if (!r.food || r.template || r.water || !(r.amount > 0)) return [];
          const food = repos.foods.getById(r.food.id);
          return food ? [entryFor(r, food, { date, meal, time: result.time, lang })] : [];
        });
        const entryIds = entries.length ? repos.diary.addEntries(entries) : [];
        const templateRows = rows.filter((r) => r.template);
        const templateEntryIds = templateRows.flatMap((r) => repos.templates.apply(r.template!.id, date, meal));
        const waterIds = rows.filter((r) => r.water && r.amount > 0).map((r) => repos.water.add(date, Math.round(r.amount), time));

        let savedTemplate: string | null = null;
        const name = (templateName ?? suggestedName).trim();
        if (saveTemplate && name) {
          const items = [...templateItemsOf(entries), ...templateRows.flatMap((r) => repos.templates.items(r.template!.id))];
          if (items.length) savedTemplate = repos.templates.create(name, meal, items);
        }

        // Learning never gets in the way of logging.
        let learned = 0;
        try {
          const writes = learnFrom(rows);
          learn(writes);
          learned = writes.length;
        } catch {
          learned = 0;
        }

        useAppStore.getState().setDate(date);
        // Opened from a link there is no screen below: go Home, never stay on rows already logged.
        if (router.canGoBack()) router.back();
        else router.replace('/');
        const count = entryIds.length + templateEntryIds.length;
        const what = count === 0 ? t('write.addedWater') : count === 1 ? t('review.added', { meal: t(`meals.${meal}`) }) : t('write.added', { count, meal: t(`meals.${meal}`) });
        const message = [what, learned > 0 ? (learned === 1 ? t('write.learnedOne') : t('write.learnedMany', { count: learned })) : null]
          .filter(Boolean)
          .join(' · ');
        toast(message, {
          label: t('common.undo'),
          onPress: () => {
            [...entryIds, ...templateEntryIds].forEach((id) => repos.diary.deleteEntry(id));
            waterIds.forEach((id) => repos.water.delete(id));
            if (savedTemplate) repos.templates.delete(savedTemplate);
          },
        });
      } catch (err) {
        toastError(err);
      } finally {
        setSaving(false);
      }
    });
  };

  const total = energy(kcal);
  const footer =
    rows.length > 0 ? (
      <View style={styles.footer}>
        <View style={styles.footerText}>
          <Txt variant="bodyStrong" tabular>
            {`${anyEstimate ? '≈ ' : ''}${total.value} ${total.unit}`}
          </Txt>
          <Txt variant="caption" tone="ink2">
            {addable.length === 1 ? t('write.oneItem') : t('write.items', { count: addable.length })}
          </Txt>
        </View>
        <Button label={t('diary.addToMeal', { meal: t(`meals.${meal}`) })} onPress={add} loading={saving} disabled={addable.length === 0} size="lg" />
      </View>
    ) : undefined;

  return (
    <KeyboardAvoidingView style={styles.flex} behavior="height">
      <Screen header={<TopBar title={t('write.title')} />} footer={footer}>
        <View style={styles.gutter}>
          <Field
            value={text}
            onChangeText={setText}
            placeholder={t('write.placeholder')}
            multiline
            autoFocus={!params.text}
            maxLength={600}
            autoCapitalize="none"
            accessibilityLabel={t('write.title')}
            help={t('write.dictation')}
          />
        </View>

        <View style={[styles.gutter, styles.when]}>
          <Chip icon={CalendarDays} label={dayLabel(date)} onPress={() => setCalendarOpen(true)} selected={false} />
          {result.time ? (
            <Txt variant="bodySmall" tone="ink2" tabular>
              {t('write.at', { time: result.time })}
            </Txt>
          ) : null}
        </View>
        <MealPicker value={meal} onChange={setPickedMeal} />
        {fromSentence ? (
          <Txt variant="caption" tone="ink3" style={[styles.gutter, styles.fromSentence]}>
            {t('write.fromSentence', { words: fromSentence })}
          </Txt>
        ) : null}

        {text.trim() === '' ? (
          <>
            <SectionTitle title={t('write.examplesTitle')} />
            {EXAMPLES.map((k) => (
              <Tap key={k} onPress={() => setText(t(k))} scale={1} style={styles.example} accessibilityHint={t('write.exampleHint')}>
                <Txt variant="bodySmall" tone="ink2">{`«${t(k)}»`}</Txt>
              </Tap>
            ))}
          </>
        ) : rows.length === 0 ? (
          <View style={[styles.gutter, styles.nothing]}>
            <Notice tone="info" text={t('write.nothingFound')} />
            <Button
              label={t('write.searchSentence')}
              variant="tonal"
              icon={Search}
              onPress={() => router.replace({ pathname: '/add', params: { date, meal, q: sentence.trim() } })}
              style={styles.alignStart}
            />
          </View>
        ) : (
          <>
            <SectionTitle title={t('write.toConfirm')} />
            {anyEstimate ? (
              <Txt variant="caption" tone="ink2" style={[styles.gutter, styles.note]}>
                {t('write.estimateNote')}
              </Txt>
            ) : null}
            {rows.map((r) => {
              const tp = r.template ? templates.find((x) => x.id === r.template!.id) : null;
              return (
                <WriteRow
                  key={r.id}
                  row={r}
                  template={tp ? { name: tp.name, count: tp.itemCount, kcal: tp.energyKcal } : null}
                  onChip={(chip) => edit(r.id, r.chip === chip ? { chip: undefined } : { chip, typed: undefined })}
                  onTyped={(n) => edit(r.id, { typed: n, chip: undefined })}
                  onChangeFood={() => setSearching({ id: r.id, query: r.written })}
                  onRemove={() => edit(r.id, { removed: true })}
                />
              );
            })}
            {missing > 0 ? (
              <Txt variant="caption" tone="ink2" style={[styles.gutter, styles.note]}>
                {t('write.missingNote')}
              </Txt>
            ) : null}
            {rows.some((r) => r.food || r.template) ? (
              <View style={styles.template}>
                <ToggleRow label={t('write.saveTemplate')} help={t('write.saveTemplateHelp')} value={saveTemplate} onChange={setSaveTemplate} />
                {saveTemplate ? (
                  <View style={styles.gutter}>
                    <Field label={t('meal.templateName')} value={templateName ?? suggestedName} onChangeText={setTemplateName} maxLength={60} />
                  </View>
                ) : null}
              </View>
            ) : null}
          </>
        )}

        <CalendarSheet
          visible={calendarOpen}
          date={date}
          onClose={() => setCalendarOpen(false)}
          onPick={(d) => {
            setPickedDate(d);
            setCalendarOpen(false);
          }}
        />
        <FoodSearchSheet visible={searching != null} onClose={() => setSearching(null)} onPick={pickFood} title={t('write.change')} initialQuery={searching?.query ?? ''} />
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gutter: { paddingHorizontal: 20 },
  when: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, marginBottom: 4 },
  fromSentence: { marginTop: 4 },
  example: { paddingHorizontal: 20, paddingVertical: 10, minHeight: 48, justifyContent: 'center' },
  nothing: { gap: 12, marginTop: 16 },
  note: { marginBottom: 4 },
  template: { marginTop: 8 },
  alignStart: { alignSelf: 'flex-start' },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  footerText: { flex: 1 },
});
