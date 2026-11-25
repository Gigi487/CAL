import { router } from 'expo-router';
import { BookOpen, Plus } from 'lucide-react-native';
import { repos } from '@/database/client';
import { useDbQuery } from '@/hooks/useDbQuery';
import { useT } from '@/i18n';
import { EmptyState, Screen, TopBar } from '@/components/ui';
import { FoodRow, foodRowData } from '@/components/food/FoodRow';

/** Personal database: foods created by hand, from labels, scans and recipes. */
export default function MyFoodsScreen() {
  const { t, lang } = useT();
  const foods = useDbQuery(() => repos.foods.personal(), [], ['foods', 'favorites']);
  return (
    <Screen header={<TopBar title={t('profile.foods')} actions={[{ icon: Plus, label: t('add.createFood'), onPress: () => router.push('/food/edit') }]} />}>
      {foods.length === 0 ? (
        <EmptyState icon={BookOpen} title={t('profile.foods')} body={t('review.saveAsFoodHelp')} action={{ label: t('add.createFood'), onPress: () => router.push('/food/edit') }} />
      ) : (
        foods.map((f) => <FoodRow key={f.id} data={foodRowData(f, lang, t(`sources.${f.source}`))} onPress={() => router.push({ pathname: '/food/[id]', params: { id: f.id } })} />)
      )}
    </Screen>
  );
}
