import { Search } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { repos } from '@/database/client';
import type { FoodSearchItem } from '@/database/repositories';
import { useT } from '@/i18n';
import { useTheme } from '@/theme';
import type { Food } from '@/types/domain';
import { Field, Sheet, Txt } from '@/components/ui';
import { FoodRow, foodRowData } from './FoodRow';

/** Local food picker in a bottom sheet (ingredients, AI match correction, comparison). */
export function FoodSearchSheet({ visible, onClose, onPick, title, initialQuery = '' }: { visible: boolean; onClose: () => void; onPick: (food: Food) => void; title: string; initialQuery?: string }) {
  return (
    <Sheet visible={visible} onClose={onClose} title={title} scroll>
      {visible ? <SearchBody key={initialQuery} initialQuery={initialQuery} onPick={onPick} /> : null}
    </Sheet>
  );
}

function SearchBody({ initialQuery, onPick }: { initialQuery: string; onPick: (food: Food) => void }) {
  const { c } = useTheme();
  const { t, lang } = useT();
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<FoodSearchItem[]>(() => (initialQuery.trim() ? repos.foods.search(initialQuery, { limit: 30 }) : repos.foods.recent(20)));

  useEffect(() => {
    const handle = setTimeout(() => {
      setResults(query.trim() ? repos.foods.search(query, { limit: 30 }) : repos.foods.recent(20));
    }, 120);
    return () => clearTimeout(handle);
  }, [query]);

  return (
    <>
      <View style={styles.search}>
        <Field
          value={query}
          onChangeText={setQuery}
          placeholder={t('add.searchPlaceholder')}
          autoFocus
          returnKeyType="search"
          leading={<Search size={18} color={c.ink2} style={styles.icon} />}
        />
      </View>
      {results.length === 0 && query.trim() ? (
        <Txt variant="body" tone="ink2" style={styles.empty}>
          {t('add.noResults', { query })}
        </Txt>
      ) : null}
      {results.map((r) => (
        <FoodRow key={r.food.id} data={foodRowData(r.food, lang)} onPress={() => onPick(r.food)} />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  search: { paddingHorizontal: 20, paddingBottom: 8 },
  icon: { marginRight: 8 },
  empty: { paddingHorizontal: 20, paddingVertical: 16 },
});
