import { router, useLocalSearchParams } from 'expo-router';
import { Globe, PencilLine, PenLine, ScanLine, Search, X, Zap } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { repos } from '@/database/client';
import type { FoodSearchItem } from '@/database/repositories';
import { useDbQuery } from '@/hooks/useDbQuery';
import { useFormat } from '@/hooks/useFormat';
import { useOnline } from '@/hooks/useNetwork';
import { useT } from '@/i18n';
import { saveCandidate, searchOnline, type ExternalFoodCandidate } from '@/services/external-food';
import { useAppStore } from '@/stores/app';
import { confirmPastDayEdit } from '@/stores/past-day';
import { toast, toastError } from '@/stores/toast';
import { useTheme } from '@/theme';
import { MEAL_TYPES, PORTION_UNITS, type MealType, type PortionUnit } from '@/types/domain';
import { addDays, todayKey } from '@/utils/date';
import { Button, Chip, ChipRow, EmptyState, IconButton, ListRow, Notice, Screen, Skeleton, TopBar, Txt } from '@/components/ui';
import { FoodRow, foodRowData } from '@/components/food/FoodRow';
import { MealPicker, mealForNow } from '@/components/meals/MealParts';

type Tab = 'recent' | 'frequent' | 'favorites' | 'templates' | 'recipes';

export default function AddFoodScreen() {
  const { c, type, radius } = useTheme();
  const { t, lang } = useT();
  const { quantity } = useFormat();
  // The last portion used, in the reader's language ("1 porzione", "2 cucchiai").
  const lastPortion = (r: FoodSearchItem) =>
    r.lastAmount && r.lastUnit && (PORTION_UNITS as readonly string[]).includes(r.lastUnit) ? quantity(r.lastAmount, r.lastUnit as PortionUnit, r.food.servingLabel) : null;
  const online = useOnline();
  const params = useLocalSearchParams<{ date?: string; meal?: MealType; q?: string }>();
  const date = params.date ?? useAppStore.getState().selectedDate ?? todayKey();
  const [meal, setMeal] = useState<MealType>(params.meal && MEAL_TYPES.includes(params.meal) ? params.meal : mealForNow());
  // "q": a sentence "Scrivi cosa hai mangiato" could not read, handed over to the search.
  const [query, setQuery] = useState(params.q ?? '');
  const [debounced, setDebounced] = useState((params.q ?? '').trim());
  const [tab, setTab] = useState<Tab>('recent');
  const [onlineState, setOnlineState] = useState<{ loading: boolean; results: ExternalFoodCandidate[]; error: boolean; offline: boolean; query: string } | null>(null);
  const controller = useRef<AbortController | null>(null);

  // Debounce: local search is instant, but avoid re-ranking on every keystroke burst.
  useEffect(() => {
    const h = setTimeout(() => setDebounced(query.trim()), 120);
    return () => clearTimeout(h);
  }, [query]);
  // A new query cancels any online search still running for the previous one.
  useEffect(() => () => controller.current?.abort(), [debounced]);
  const shownOnline = onlineState && onlineState.query === debounced ? onlineState : null;

  const local = useDbQuery(() => (debounced ? repos.foods.search(debounced, { limit: 40 }) : []), [debounced], ['foods', 'usage', 'favorites']);
  const lists = useDbQuery(
    () => ({
      recent: repos.foods.recent(25),
      frequent: repos.foods.frequent(25),
      favorites: repos.foods.favorites(),
    }),
    [],
    ['usage', 'favorites', 'foods'],
  );
  const templates = useDbQuery(() => repos.templates.list(), [], ['templates']);
  const suggested = useDbQuery(() => repos.foods.suggestedForMeal(meal, addDays(todayKey(), -60)), [meal], ['entries', 'foods']);
  const recipes = useDbQuery(() => repos.recipes.list(), [], ['recipes']);

  const openFood = (id: string, item?: FoodSearchItem) =>
    router.push({ pathname: '/food/[id]', params: { id, date, meal, amount: item?.lastAmount ? String(item.lastAmount) : undefined, unit: item?.lastUnit ?? undefined } });

  const runOnline = async () => {
    controller.current?.abort();
    const ctrl = new AbortController();
    controller.current = ctrl;
    setOnlineState({ loading: true, results: [], error: false, offline: false, query: debounced });
    try {
      const res = await searchOnline(repos, debounced, lang, ctrl.signal);
      if (!ctrl.signal.aborted) setOnlineState({ loading: false, results: res.candidates, error: res.error, offline: res.offline, query: debounced });
    } catch (e) {
      if (!ctrl.signal.aborted) {
        setOnlineState(null);
        toastError(e);
      }
    }
  };

  const applyTemplate = (id: string, name: string) =>
    confirmPastDayEdit(date, () => {
      try {
        const ids = repos.templates.apply(id, date, meal);
        useAppStore.getState().setDate(date);
        router.back();
        toast(t('add.addedTemplate', { name, meal: t(`meals.${meal}`) }), { label: t('common.undo'), onPress: () => ids.forEach((i) => repos.diary.deleteEntry(i)) });
      } catch (e) {
        toastError(e);
      }
    });

  const listFor = (k: 'recent' | 'frequent' | 'favorites') => lists[k];
  const emptyText: Record<Tab, string> = {
    recent: t('add.emptyRecent'),
    frequent: t('add.emptyRecent'),
    favorites: t('add.emptyFavorites'),
    templates: t('add.emptyTemplates'),
    recipes: t('add.emptyRecipes'),
  };

  return (
    <Screen header={<TopBar title={t('add.title', { meal: t(`meals.${meal}`) })} />}>
      <View style={styles.searchWrap}>
        <View style={[styles.search, { backgroundColor: c.surface2, borderRadius: radius.pill }]}>
          <Search size={20} color={c.ink2} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('add.searchPlaceholder')}
            placeholderTextColor={c.ink3}
            selectionColor={c.semola}
            autoFocus
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={() => debounced.length >= 3 && void runOnline()}
            style={[type.body, styles.input, { color: c.ink }]}
            accessibilityLabel={t('add.searchPlaceholder')}
            maxFontSizeMultiplier={1.6}
          />
          {query ? <IconButton icon={X} label={t('common.close')} onPress={() => setQuery('')} size={40} /> : null}
          <IconButton icon={ScanLine} label={t('home.quick.scan')} onPress={() => router.push({ pathname: '/scan', params: { date, meal } })} size={40} />
        </View>
      </View>
      <MealPicker value={meal} onChange={setMeal} />

      {debounced ? (
        <View>
          {local.length > 0 ? (
            <Txt variant="label" tone="ink2" style={styles.groupLabel}>
              {t('add.localResults')}
            </Txt>
          ) : null}
          {local.map((r) => (
            <FoodRow key={r.food.id} data={foodRowData(r.food, lang, r.useCount > 0 ? `×${r.useCount}` : null)} onPress={() => openFood(r.food.id, r)} />
          ))}
          {local.length === 0 && !shownOnline ? <EmptyState icon={Search} title={t('add.noResults', { query: debounced })} body={t('add.noResultsBody')} /> : null}

          {shownOnline ? (
            <View>
              <Txt variant="label" tone="ink2" style={styles.groupLabel}>
                {t('add.onlineResults')}
              </Txt>
              {shownOnline.loading ? (
                <View style={styles.skeletons}>
                  {[0, 1, 2].map((i) => (
                    <View key={i} style={styles.skeletonRow}>
                      <View style={styles.flex}>
                        <Skeleton height={16} width="70%" />
                        <Skeleton height={12} width="45%" style={styles.mt6} />
                      </View>
                      <Skeleton height={20} width={48} />
                    </View>
                  ))}
                </View>
              ) : null}
              {shownOnline.offline ? <Notice tone="offline" text={t('errors.offline')} style={styles.notice} /> : null}
              {shownOnline.error ? <Notice tone="info" text={t('add.onlineError')} style={styles.notice} /> : null}
              {shownOnline.results.map((cand) => (
                <FoodRow
                  key={cand.key}
                  data={{ name: cand.name, brand: cand.brand, basis: cand.basis, energyKcal: cand.energyKcal, protein: cand.protein, carbs: cand.carbs, fat: cand.fat, imageUri: cand.imageUrl, meta: 'Open Food Facts' }}
                  onPress={() => {
                    try {
                      openFood(saveCandidate(repos, cand));
                    } catch (e) {
                      toastError(e);
                    }
                  }}
                />
              ))}
              {!shownOnline.loading && shownOnline.results.length === 0 && !shownOnline.offline ? (
                <Txt variant="body" tone="ink2" style={styles.groupLabel}>
                  {t('add.noResults', { query: shownOnline.query })}
                </Txt>
              ) : null}
            </View>
          ) : debounced.length >= 3 ? (
            <View style={styles.onlineBtn}>
              <Button label={t('add.searchOnline')} variant="outlined" icon={Globe} onPress={runOnline} disabled={!online} />
              {!online ? <Notice tone="offline" text={t('errors.offline')} style={styles.mt8} /> : null}
            </View>
          ) : null}

          <View style={styles.createRow}>
            {/\s/.test(debounced) ? (
              <Button label={t('add.asSentence')} variant="text" icon={PencilLine} onPress={() => router.replace({ pathname: '/write', params: { date, meal, text: debounced } })} />
            ) : null}
            <Button label={t('add.createFood')} variant="text" icon={PenLine} onPress={() => router.push({ pathname: '/food/edit', params: { date, meal, log: '1', name: debounced } })} />
            <Button label={t('add.quickAdd')} variant="text" icon={Zap} onPress={() => router.push({ pathname: '/quick-add', params: { date, meal } })} />
          </View>
        </View>
      ) : (
        <View>
          <View style={styles.shortcuts}>
            {/* Replaces this screen: after adding, back leads where Aggiungi was opened from. */}
            <ListRow icon={PencilLine} title={t('meal.write')} subtitle={t('meal.writeHelp')} onPress={() => router.replace({ pathname: '/write', params: { date, meal } })} />
            <ListRow icon={PenLine} title={t('add.createFood')} onPress={() => router.push({ pathname: '/food/edit', params: { date, meal, log: '1' } })} />
            <ListRow icon={Zap} title={t('add.quickAdd')} subtitle={t('add.quickAddBody')} onPress={() => router.push({ pathname: '/quick-add', params: { date, meal } })} />
          </View>
          {suggested.length > 0 ? (
            <View>
              <Txt variant="label" tone="ink2" style={styles.groupLabel}>
                {t('add.usually', { meal: t(`meals.${meal}`).toLowerCase() })}
              </Txt>
              {suggested.map((r) => (
                <FoodRow key={`s-${r.food.id}`} data={foodRowData(r.food, lang, lastPortion(r))} onPress={() => openFood(r.food.id, r)} />
              ))}
            </View>
          ) : null}
          <ChipRow style={styles.tabs}>
            {(['recent', 'frequent', 'favorites', 'templates', 'recipes'] as Tab[]).map((k) => (
              <Chip key={k} label={t(`add.tabs.${k}`)} selected={tab === k} onPress={() => setTab(k)} />
            ))}
          </ChipRow>
          {tab === 'templates' ? (
            templates.length === 0 ? (
              <EmptyState title={t('templates.empty')} body={emptyText.templates} />
            ) : (
              templates.map((tp) => (
                <ListRow
                  key={tp.id}
                  title={tp.name}
                  subtitle={`${t('templates.items', { count: tp.itemCount })} · ${Math.round(tp.energyKcal)} kcal · ${tp.itemNames.slice(0, 3).join(', ')}`}
                  trailing={<Button label={t('add.applyTemplate')} variant="tonal" onPress={() => applyTemplate(tp.id, tp.name)} />}
                />
              ))
            )
          ) : tab === 'recipes' ? (
            recipes.length === 0 ? (
              <EmptyState title={t('recipes.empty')} body={emptyText.recipes} action={{ label: t('recipes.new'), onPress: () => router.push({ pathname: '/recipes/[id]', params: { id: 'new' } }) }} />
            ) : (
              recipes.map((r) => (
                <ListRow
                  key={r.id}
                  title={r.name}
                  subtitle={`${r.servings} ${t('units.servings')}`}
                  chevron
                  onPress={() => (r.foodId ? router.push({ pathname: '/food/[id]', params: { id: r.foodId, date, meal, unit: 'serving', amount: '1' } }) : undefined)}
                />
              ))
            )
          ) : listFor(tab).length === 0 ? (
            <EmptyState title={t(`add.tabs.${tab}`)} body={emptyText[tab]} />
          ) : (
            listFor(tab).map((r) => <FoodRow key={r.food.id} data={foodRowData(r.food, lang, lastPortion(r))} onPress={() => openFood(r.food.id, r)} />)
          )}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  searchWrap: { paddingHorizontal: 16, paddingBottom: 4 },
  search: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 4, minHeight: 52, gap: 8 },
  input: { flex: 1, paddingVertical: 0, minHeight: 48 },
  groupLabel: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 4 },
  skeletons: { paddingHorizontal: 20, gap: 16, paddingVertical: 8 },
  skeletonRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  mt6: { marginTop: 6 },
  mt8: { marginTop: 8 },
  notice: { marginHorizontal: 20, marginVertical: 6 },
  onlineBtn: { paddingHorizontal: 20, paddingTop: 16 },
  createRow: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, paddingTop: 12 },
  shortcuts: { paddingTop: 4 },
  tabs: { paddingTop: 8 },
});
