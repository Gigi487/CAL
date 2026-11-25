import { Bookmark } from 'lucide-react-native';
import { Image, StyleSheet, View } from 'react-native';
import { useFormat } from '@/hooks/useFormat';
import { useTheme } from '@/theme';
import type { Food } from '@/types/domain';
import { ProvenanceMark, Tap, Txt } from '@/components/ui';

export interface FoodRowData {
  name: string;
  brand: string | null;
  basis: '100g' | '100ml';
  energyKcal: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  imageUri?: string | null;
  isFavorite?: boolean;
  isEstimated?: boolean;
  meta?: string | null;
}

export const foodRowData = (f: Food, lang: 'it' | 'en', meta?: string | null): FoodRowData => ({
  name: lang === 'en' && f.source === 'generic' && f.altName ? f.altName : f.name,
  brand: f.brand,
  basis: f.basis,
  energyKcal: f.nutrients.energyKcal ?? null,
  protein: f.nutrients.protein ?? null,
  carbs: f.nutrients.carbs ?? null,
  fat: f.nutrients.fat ?? null,
  imageUri: f.imageUri,
  isFavorite: f.isFavorite,
  isEstimated: f.isEstimated,
  meta,
});

/** Search result: name, brand, kcal per 100 and the three macros on one line. */
export function FoodRow({ data, onPress, onLongPress, trailing }: { data: FoodRowData; onPress: () => void; onLongPress?: () => void; trailing?: React.ReactNode }) {
  const { c, radius } = useTheme();
  const { num, grams } = useFormat();
  const unit = data.basis === '100ml' ? 'ml' : 'g';
  return (
    <Tap onPress={onPress} onLongPress={onLongPress} scale={1} style={styles.row} accessibilityLabel={`${data.name}${data.brand ? `, ${data.brand}` : ''}, ${num(data.energyKcal)} kcal per 100 ${unit}`}>
      {data.imageUri ? (
        <Image source={{ uri: data.imageUri }} style={[styles.thumb, { borderRadius: radius.sm, backgroundColor: c.surface2 }]} />
      ) : null}
      <View style={styles.main}>
        <View style={styles.titleRow}>
          <Txt variant="bodyStrong" numberOfLines={1} style={styles.flexShrink}>
            {data.name}
          </Txt>
          {data.isFavorite ? <Bookmark size={14} color={c.semolaText} fill={c.semolaText} /> : null}
          {data.isEstimated ? <ProvenanceMark source="estimated" width={14} /> : null}
        </View>
        <Txt variant="bodySmall" tone="ink2" numberOfLines={1} tabular>
          {[data.brand, data.meta].filter(Boolean).join(' · ') ||
            `P ${grams(data.protein)} · C ${grams(data.carbs)} · G ${grams(data.fat)}`}
        </Txt>
        {data.brand || data.meta ? (
          <Txt variant="caption" tone="ink3" numberOfLines={1} tabular>
            {`P ${grams(data.protein)} · C ${grams(data.carbs)} · G ${grams(data.fat)}`}
          </Txt>
        ) : null}
      </View>
      <View style={styles.kcal}>
        <Txt variant="bodyStrong" tabular>
          {num(data.energyKcal)}
        </Txt>
        <Txt variant="caption" tone="ink2">
          {`kcal / 100 ${unit}`}
        </Txt>
      </View>
      {trailing}
    </Tap>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingHorizontal: 20, paddingVertical: 10, gap: 12 },
  thumb: { width: 44, height: 44 },
  main: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flexShrink: { flexShrink: 1 },
  kcal: { alignItems: 'flex-end', minWidth: 64 },
});
