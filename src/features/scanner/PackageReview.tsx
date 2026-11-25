import { router } from 'expo-router';
import { ScanText } from 'lucide-react-native';
import { useMemo } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { useFormat } from '@/hooks/useFormat';
import { completeNutrients, toPer100 } from '@/services/nutrition/calc';
import { analyzeIngredients } from '@/services/nutrition/ingredients';
import { extractColumn } from '@/services/ocr/label-parser';
import { useTheme } from '@/theme';
import { toAppError } from '@/utils/errors';
import type { FoodSource, NutrientValues, PortionContext, ValueSources } from '@/types/domain';
import { Button, Card, Notice, Txt } from '@/components/ui';
import { portionContextOf } from '@/database/mappers';
import { IngredientAnalysisView } from '@/components/food/IngredientAnalysisView';
import { LogForm, type LogFormInitial } from './LogForm';
import { aiNutritionToValues, type PackageScanResult } from './pipeline';
import type { ScanSession } from './store';

export function PackageReview({ session, result }: { session: ScanSession; result: PackageScanResult }) {
  const { c, radius } = useTheme();
  const { t } = useT();
  const { grams } = useFormat();
  const a = result.analysis;
  const name = a ? [a.product_name, a.variant].filter(Boolean).join(' ') : '';
  const ingredients = useMemo(() => analyzeIngredients(a?.ingredients_text), [a?.ingredients_text]);

  const initial: LogFormInitial = useMemo(() => {
    const base = {
      name,
      brand: a?.brand ?? null,
      barcode: result.barcode,
      ingredientsText: a?.ingredients_text ?? null,
      allergens: [...new Set([...(a?.allergens ?? []), ...ingredients.allergens])],
      additives: ingredients.additives.map((x) => x.code),
      photoUri: session.photoUri,
      date: session.date,
      meal: session.meal,
    };
    // 1. Known product (local database / Open Food Facts)
    if (result.barcodeLookup?.status === 'found') {
      const f = result.barcodeLookup.food;
      return {
        ...base,
        name: f.name,
        brand: f.brand,
        per100: f.nutrients,
        sources: f.valueSources,
        basis: f.basis,
        ctx: portionContextOf(f),
        dataSource: 'database',
        isEstimated: false,
        foodSource: f.source,
        saveAsFoodDefault: false,
      };
    }
    // 2. Nutrition table read by OCR on the same photo
    if (result.label) {
      const ex = extractColumn(result.label.parsed, result.label.parsed.defaultColumn);
      if (ex) {
        const unit = ex.basis === '100ml' ? 'ml' : 'g';
        return {
          ...base,
          per100: ex.per100,
          sources: ex.sources,
          basis: ex.basis,
          ctx: {
            basis: ex.basis,
            servingAmount: a?.serving_size?.unit === unit ? a.serving_size.amount : null,
            servingLabel: a?.serving_size?.label ?? null,
            packageAmount: a?.package_size?.unit === unit ? a.package_size.amount : null,
            density: unit === 'ml' ? 1 : null,
          },
          dataSource: 'label',
          isEstimated: false,
          foodSource: 'label',
          bounded: ex.boundedFields,
          saveAsFoodDefault: true,
        };
      }
    }
    // 3. Values the AI read from the package
    const unit = a?.nutrition_basis === 'per_100ml' ? 'ml' : 'g';
    const basis = unit === 'ml' ? '100ml' : '100g';
    let per100: NutrientValues = aiNutritionToValues(a?.nutrition);
    let source: 'label_ai' | 'calculated' = 'label_ai';
    if (a?.nutrition_basis === 'per_serving' && a.serving_size?.amount) {
      per100 = toPer100(per100, a.serving_size.amount);
      source = 'calculated';
    } else if (a?.nutrition_basis === 'none' || a?.nutrition_basis === 'per_serving') {
      per100 = {};
    }
    const sources: ValueSources = Object.fromEntries(Object.entries(per100).filter(([, v]) => v != null).map(([k]) => [k, source]));
    const done = completeNutrients(per100, sources);
    const ctx: PortionContext = {
      basis,
      servingAmount: a?.serving_size?.unit === unit ? a.serving_size.amount : null,
      servingLabel: a?.serving_size?.label ?? null,
      packageAmount: a?.package_size?.unit === unit ? a.package_size.amount : null,
      density: unit === 'ml' ? 1 : null,
    };
    return { ...base, per100: done.values, sources: done.sources, basis, ctx, dataSource: 'label_ai', isEstimated: false, foodSource: 'label', saveAsFoodDefault: true };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  const hasValues = Object.values(initial.per100).some((v) => v != null);

  const found = result.barcodeLookup?.status === 'found' ? result.barcodeLookup : null;
  // Where the values come from, the code read and (when the package could not be analysed) why:
  // one compact row next to a thumbnail of the photo instead of a large picture and stacked notices.
  const sourceLine = found ? `${t('sources.database')}: ${foodOriginLabel(found.food.source, t)}` : result.label ? t('review.labelNotice') : null;
  const aiNote = !a && result.analysisError ? analysisErrorText(toAppError(result.analysisError).code, t) : null;

  const header = (
    <View style={styles.header}>
      <View style={styles.sourceRow}>
        <Image source={{ uri: session.photoUri }} style={[styles.thumb, { borderRadius: radius.md, backgroundColor: c.surface2 }]} resizeMode="cover" accessibilityIgnoresInvertColors />
        <View style={styles.flex}>
          {sourceLine ? (
            <Txt variant={found ? 'bodyStrong' : 'bodySmall'} tone={found ? 'ink' : 'ink2'}>
              {sourceLine}
            </Txt>
          ) : null}
          {result.barcode ? (
            <Txt variant="bodySmall" tone="ink2" tabular>
              {`EAN ${result.barcode}`}
            </Txt>
          ) : null}
          {aiNote ? (
            <Txt variant="caption" tone="ink3" style={styles.mt4}>
              {aiNote}
            </Txt>
          ) : null}
        </View>
      </View>
      {!found && !result.label ? <Notice tone="warning" text={hasValues ? t('review.labelAiNotice') : t('review.missingNutrition')} /> : null}
      {!hasValues ? (
        <Button
          label={t('scanner.photographLabel')}
          icon={ScanText}
          variant="tonal"
          onPress={() => router.replace({ pathname: '/scan', params: { mode: 'label', date: session.date, meal: session.meal, barcode: result.barcode ?? undefined, name, brand: a?.brand ?? undefined } })}
        />
      ) : null}
      {a ? (
        <Card>
          <Txt variant="label" tone="ink2">
            {t('review.packageInfo')}
          </Txt>
          <Txt variant="title" style={styles.mt4}>
            {name}
          </Txt>
          <Txt variant="bodySmall" tone="ink2">
            {[a.brand, a.package_size ? `${grams(a.package_size.amount)} ${a.package_size.unit}` : null, a.serving_size ? `${t('units.serving')} ${grams(a.serving_size.amount)} ${a.serving_size.unit}` : null].filter(Boolean).join(' · ')}
          </Txt>
          {a.allergens.length || a.may_contain.length || a.ingredients_text ? (
            <IngredientAnalysisView text={a.ingredients_text} extraAllergens={a.allergens} extraMayContain={a.may_contain} style={styles.mt12} />
          ) : null}
        </Card>
      ) : null}
      <View style={{ height: 1, backgroundColor: c.lineSoft }} />
    </View>
  );

  return <LogForm header={header} initial={initial} />;
}

/** Where a barcode match really comes from: a cached Open Food Facts product stays Open Food Facts. */
function foodOriginLabel(source: FoodSource, t: (key: string) => string): string {
  return source === 'user' || source === 'label' || source === 'ai' ? t('sources.user') : t(`sources.${source}`);
}

/** Package analysis is optional when the barcode or the label already gave the values. */
function analysisErrorText(code: string, t: (key: string) => string): string {
  return code === 'provider_not_configured' ? t('review.packageNoAi') : t(`errors.${code}`);
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, gap: 12, paddingBottom: 8 },
  sourceRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  thumb: { width: 72, height: 72 },
  flex: { flex: 1, gap: 2 },
  mt4: { marginTop: 4 },
  mt12: { marginTop: 12 },
});
