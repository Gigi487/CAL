import { router } from 'expo-router';
import { Images } from 'lucide-react-native';
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { repos } from '@/database/client';
import { useDbQuery } from '@/hooks/useDbQuery';
import { useFormat } from '@/hooks/useFormat';
import { useT } from '@/i18n';
import { useTheme } from '@/theme';
import { EmptyState, Screen, Tap, TopBar } from '@/components/ui';

/** Photo history as a packed grid of whole cells; a cell opens its diary entry. */
export default function PhotosScreen() {
  const { c } = useTheme();
  const { t } = useT();
  const { shortDate } = useFormat();
  const { width } = useWindowDimensions();
  const photos = useDbQuery(() => repos.diary.photos(300), [], ['entries', 'images']);
  const cols = width >= 600 ? 5 : 3;
  const size = Math.floor((width - 4 * (cols + 1)) / cols);
  return (
    <Screen header={<TopBar title={t('photos.title')} />}>
      {photos.length === 0 ? (
        <EmptyState icon={Images} title={t('photos.empty')} body={t('photos.emptyBody')} />
      ) : (
        <View style={styles.grid}>
          {photos.map((p) => (
            <Tap key={p.id} onPress={() => router.push({ pathname: '/entry/[id]', params: { id: p.id } })} scale={0.96} ripple={false} accessibilityLabel={`${p.name}, ${shortDate(p.date)}`} style={{ width: size, height: size, margin: 2 }}>
              <Image source={{ uri: p.uri ?? undefined }} style={[styles.img, { backgroundColor: c.surface2 }]} />
            </Tap>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 2 },
  img: { width: '100%', height: '100%', borderRadius: 6 },
});
