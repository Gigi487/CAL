import { router } from 'expo-router';
import { ChefHat, Plus } from 'lucide-react-native';
import { repos } from '@/database/client';
import { useRecipes } from '@/hooks/useData';
import { useFormat } from '@/hooks/useFormat';
import { useT } from '@/i18n';
import { Button, EmptyState, ListRow, Screen, TopBar } from '@/components/ui';

export default function RecipesScreen() {
  const { t } = useT();
  const { num } = useFormat();
  const recipes = useRecipes();
  return (
    <Screen
      header={<TopBar title={t('recipes.title')} actions={[{ icon: Plus, label: t('recipes.new'), onPress: () => router.push({ pathname: '/recipes/[id]', params: { id: 'new' } }) }]} />}
    >
      {recipes.length === 0 ? (
        <EmptyState icon={ChefHat} title={t('recipes.empty')} body={t('recipes.emptyBody')} action={{ label: t('recipes.new'), onPress: () => router.push({ pathname: '/recipes/[id]', params: { id: 'new' } }) }} />
      ) : (
        recipes.map((r) => {
          const detail = repos.recipes.get(r.id);
          const perServing = detail?.nutrition.perServing.energyKcal;
          return (
            <ListRow
              key={r.id}
              icon={ChefHat}
              title={r.name}
              subtitle={`${num(r.servings)} ${t('units.servings')} · ${num(perServing)} kcal / ${t('units.serving')}`}
              chevron
              onPress={() => router.push({ pathname: '/recipes/[id]', params: { id: r.id } })}
            />
          );
        })
      )}
      {recipes.length > 0 ? <Button label={t('recipes.new')} variant="text" icon={Plus} onPress={() => router.push({ pathname: '/recipes/[id]', params: { id: 'new' } })} style={{ alignSelf: 'center', marginTop: 12 }} /> : null}
    </Screen>
  );
}
