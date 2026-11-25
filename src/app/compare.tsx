import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { repos } from '@/database/client';
import { useFormat } from '@/hooks/useFormat';
import { useT } from '@/i18n';
import { nutrientDensity } from '@/services/nutrition/calc';
import { useTheme } from '@/theme';
import type { NutrientKey } from '@/types/domain';
import { EmptyState, Screen, TopBar, Txt } from '@/components/ui';
import { MacroBand } from '@/components/nutrition/Summary';

const ROWS: { key: NutrientKey; unit: string }[] = [
  { key: 'energyKcal', unit: 'kcal' },
  { key: 'protein', unit: 'g' },
  { key: 'carbs', unit: 'g' },
  { key: 'sugars', unit: 'g' },
  { key: 'fat', unit: 'g' },
  { key: 'saturatedFat', unit: 'g' },
  { key: 'fiber', unit: 'g' },
  { key: 'salt', unit: 'g' },
];

/** Side-by-side comparison per 100 g/ml. Differences are shown, not judged. */
export default function CompareScreen() {
  const { c } = useTheme();
  const { t, lang } = useT();
  const { grams, num } = useFormat();
  const { a, b } = useLocalSearchParams<{ a: string; b: string }>();
  const fa = repos.foods.getById(a);
  const fb = repos.foods.getById(b);
  if (!fa || !fb) {
    return (
      <Screen header={<TopBar title={t('compare.title')} />}>
        <EmptyState title={t('food.notFound')} />
      </Screen>
    );
  }
  const name = (f: typeof fa) => (lang === 'en' && f.source === 'generic' && f.altName ? f.altName : f.name);
  const da = nutrientDensity(fa.nutrients);
  const db = nutrientDensity(fb.nutrients);
  return (
    <Screen header={<TopBar title={t('compare.title')} subtitle={t('compare.per100')} />}>
      <View style={[styles.row, styles.head, { borderBottomColor: c.ink }]}>
        <View style={styles.label} />
        {[fa, fb].map((f) => (
          <View key={f.id} style={styles.col}>
            <Txt variant="bodyStrong" numberOfLines={2} align="right">
              {name(f)}
            </Txt>
            <MacroBand values={f.nutrients} width="100%" style={styles.band} />
          </View>
        ))}
      </View>
      {ROWS.map((r) => {
        const va = fa.nutrients[r.key];
        const vb = fb.nutrients[r.key];
        const hiA = va != null && vb != null && va > vb * 1.05;
        const hiB = va != null && vb != null && vb > va * 1.05;
        return (
          <View key={r.key} style={[styles.row, { borderBottomColor: c.lineSoft }]}>
            <Txt variant="body" style={styles.label}>
              {t(`nutrients.${r.key}`)}
            </Txt>
            {[
              [va, hiA],
              [vb, hiB],
            ].map(([v, hi], i) => (
              <Txt key={i} variant={hi ? 'bodyStrong' : 'body'} tabular align="right" style={styles.col} color={hi ? c.ink : c.ink2}>
                {v == null ? '–' : `${r.unit === 'kcal' ? num(v as number) : grams(v as number)} ${r.unit}`}
              </Txt>
            ))}
          </View>
        );
      })}
      <View style={[styles.row, { borderBottomColor: c.lineSoft }]}>
        <Txt variant="body" style={styles.label}>
          {t('food.density')}
        </Txt>
        {[da, db].map((d, i) => (
          <Txt key={i} variant="bodySmall" tone="ink2" tabular align="right" style={styles.col}>
            {d ? `P ${num(d.proteinPer100Kcal, 1)} · F ${num(d.fiberPer100Kcal, 1)}` : '–'}
          </Txt>
        ))}
      </View>
      <Txt variant="caption" tone="ink3" style={styles.note}>
        {`${t('food.densityProtein', { value: 'P' })} · ${t('food.densityFiber', { value: 'F' })}`}
      </Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, minHeight: 48, borderBottomWidth: StyleSheet.hairlineWidth, gap: 12 },
  head: { borderBottomWidth: 2, paddingVertical: 8 },
  label: { flex: 1.1 },
  col: { flex: 1 },
  band: { marginTop: 6 },
  note: { paddingHorizontal: 20, paddingTop: 10 },
});
