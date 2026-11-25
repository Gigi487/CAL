import { useMemo, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useT } from '@/i18n';
import { analyzeIngredients, type EuAllergen } from '@/services/nutrition/ingredients';
import { useTheme } from '@/theme';
import { Tap, Txt } from '@/components/ui';

const ALLERGEN_IT: Record<EuAllergen, string> = {
  gluten: 'Glutine',
  crustaceans: 'Crostacei',
  eggs: 'Uova',
  fish: 'Pesce',
  peanuts: 'Arachidi',
  soy: 'Soia',
  milk: 'Latte',
  nuts: 'Frutta a guscio',
  celery: 'Sedano',
  mustard: 'Senape',
  sesame: 'Sesamo',
  sulphites: 'Solfiti',
  lupin: 'Lupini',
  molluscs: 'Molluschi',
};
const ALLERGEN_EN: Record<EuAllergen, string> = {
  gluten: 'Gluten',
  crustaceans: 'Crustaceans',
  eggs: 'Eggs',
  fish: 'Fish',
  peanuts: 'Peanuts',
  soy: 'Soy',
  milk: 'Milk',
  nuts: 'Tree nuts',
  celery: 'Celery',
  mustard: 'Mustard',
  sesame: 'Sesame',
  sulphites: 'Sulphites',
  lupin: 'Lupin',
  molluscs: 'Molluscs',
};

function Tags({ items, tone }: { items: string[]; tone: 'strong' | 'soft' }) {
  const { c, radius } = useTheme();
  return (
    <View style={styles.tags}>
      {items.map((a) => (
        <View key={a} style={[styles.tag, { borderRadius: radius.sm, backgroundColor: tone === 'strong' ? c.surface3 : 'transparent', borderColor: c.line }]}>
          <Txt variant="caption">{a}</Txt>
        </View>
      ))}
    </View>
  );
}

/**
 * Ingredient analysis (offline, deterministic): main ingredients, declared allergens,
 * "may contain" traces, E-number additives. Facts only: no ratings or judgements.
 */
export function IngredientAnalysisView({ text, extraAllergens = [], extraMayContain = [], style }: { text: string | null | undefined; extraAllergens?: string[]; extraMayContain?: string[]; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const { t, lang } = useT();
  const [open, setOpen] = useState(false);
  const analysis = useMemo(() => analyzeIngredients(text), [text]);
  const names = lang === 'it' ? ALLERGEN_IT : ALLERGEN_EN;
  const allergens = [...new Set([...analysis.allergens.map((a) => names[a]), ...extraAllergens.map((a) => a.charAt(0).toUpperCase() + a.slice(1))])];
  const traces = [...new Set([...analysis.mayContain.map((a) => names[a]), ...extraMayContain.map((a) => a.charAt(0).toUpperCase() + a.slice(1))])].filter((a) => !allergens.includes(a));

  return (
    <View style={[styles.wrap, style]}>
      {analysis.mainIngredients.length ? (
        <View style={styles.block}>
          <Txt variant="label" tone="ink2">
            {t('food.mainIngredients')}
          </Txt>
          <Txt variant="body">
            {analysis.mainIngredients.map((i) => (i.percent != null ? `${i.name} ${String(i.percent).replace('.', ',')}%` : i.name)).join(', ')}
          </Txt>
        </View>
      ) : null}
      {allergens.length ? (
        <View style={styles.block}>
          <Txt variant="label" tone="ink2">
            {t('food.allergens')}
          </Txt>
          <Tags items={allergens} tone="strong" />
        </View>
      ) : null}
      {traces.length ? (
        <View style={styles.block}>
          <Txt variant="label" tone="ink2">
            {t('food.mayContain')}
          </Txt>
          <Tags items={traces} tone="soft" />
        </View>
      ) : null}
      {text ? (
        <View style={styles.block}>
          <Txt variant="label" tone="ink2">
            {t('food.additives')}
          </Txt>
          <Txt variant="bodySmall" tone={analysis.additives.length ? 'ink' : 'ink2'}>
            {analysis.additives.length ? analysis.additives.map((a) => (a.name ? `${a.code} (${a.name})` : a.code)).join(', ') : t('food.noAdditives')}
          </Txt>
        </View>
      ) : null}
      {text ? (
        <Tap onPress={() => setOpen((o) => !o)} scale={1} ripple={false} style={styles.block} accessibilityLabel={t('food.ingredients')}>
          <Txt variant="label" tone="ink2">
            {t('food.ingredients')}
          </Txt>
          <Txt variant="bodySmall" color={c.ink2} numberOfLines={open ? undefined : 3}>
            {text}
          </Txt>
        </Tap>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  block: { gap: 6 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { paddingHorizontal: 8, paddingVertical: 4, borderWidth: StyleSheet.hairlineWidth },
});
