import { router } from 'expo-router';
import { RotateCcw } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { useFormat } from '@/hooks/useFormat';
import { extractColumn, type LabelColumn } from '@/services/ocr/label-parser';
import type { LabelReadResult } from '@/services/ocr/label-reader';
import { analyzeIngredients } from '@/services/nutrition/ingredients';
import { useTheme } from '@/theme';
import type { OcrFrame } from '@/services/ocr/types';
import type { PortionContext, ValueSources } from '@/types/domain';
import { Button, Chip, ChipRow, Notice, NumberField, Txt } from '@/components/ui';
import { LogForm } from './LogForm';
import type { ScanSession } from './store';

/** Photo actually read, with the detected table area outlined (the "auto crop"). */
export function RegionPreview({ uri, region }: { uri: string; region: OcrFrame | null }) {
  const { c, radius } = useTheme();
  const { t } = useT();
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    Image.getSize(uri, (w, h) => setSize({ w, h }), () => setSize(null));
  }, [uri]);
  let overlay = null;
  if (region && size && box) {
    const scale = Math.min(box.w / size.w, box.h / size.h);
    const offX = (box.w - size.w * scale) / 2;
    const offY = (box.h - size.h * scale) / 2;
    overlay = (
      <View
        pointerEvents="none"
        accessibilityLabel={t('review.tableRegion')}
        style={{
          position: 'absolute',
          left: offX + region.x * scale - 4,
          top: offY + region.y * scale - 4,
          width: region.width * scale + 8,
          height: region.height * scale + 8,
          borderWidth: 2,
          borderColor: c.semola,
          borderRadius: 6,
        }}
      />
    );
  }
  return (
    <View style={[styles.preview, { backgroundColor: c.surface1, borderRadius: radius.lg }]} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="contain" accessibilityIgnoresInvertColors />
      {overlay}
    </View>
  );
}

function columnLabel(col: LabelColumn, t: (k: string, p?: Record<string, string | number>) => string, grams: (v: number) => string): string {
  switch (col.basis) {
    case 'per100g':
      return t('review.column.per100g');
    case 'per100ml':
      return t('review.column.per100ml');
    case 'serving':
      return col.quantity ? t('review.column.servingQty', { value: `${grams(col.quantity)} ${col.quantityUnit ?? 'g'}` }) : t('review.column.serving');
    case 'package':
      return t('review.column.package');
    default:
      return t('review.column.unknown', { index: col.index + 1 });
  }
}

export function LabelReview({ session, result }: { session: ScanSession; result: LabelReadResult }) {
  const { t } = useT();
  const { grams } = useFormat();
  const { parsed } = result;
  const [col, setCol] = useState(parsed.defaultColumn);
  const [qty, setQty] = useState<number | null>(null);
  const column = parsed.columns[col];
  const needsQty = !!column && column.basis !== 'per100g' && column.basis !== 'per100ml' && !column.quantity;
  const extraction = useMemo(() => extractColumn(parsed, col, needsQty ? qty : null), [parsed, col, qty, needsQty]);
  const ingredients = useMemo(() => analyzeIngredients(parsed.ingredientsText), [parsed.ingredientsText]);

  const sources: ValueSources = useMemo(() => {
    if (!extraction) return {};
    if (result.method !== 'ai') return extraction.sources;
    return Object.fromEntries(Object.entries(extraction.sources).map(([k, v]) => [k, v === 'label' ? 'label_ai' : v]));
  }, [extraction, result.method]);

  const basisUnit = extraction?.basis === '100ml' ? 'ml' : 'g';
  const ctx: PortionContext = {
    basis: extraction?.basis ?? '100g',
    servingAmount: parsed.servingSize && parsed.servingSize.unit === basisUnit ? parsed.servingSize.amount : column?.basis === 'serving' ? (column.quantity ?? qty) : null,
    servingLabel: null,
    packageAmount: parsed.packageSize && parsed.packageSize.unit === basisUnit ? parsed.packageSize.amount : null,
    density: basisUnit === 'ml' ? 1 : null,
  };

  const header = (
    <View style={styles.header}>
      <RegionPreview uri={result.imageUri} region={parsed.region} />
      <Notice tone={result.method === 'ai' ? 'warning' : 'info'} text={result.method === 'ai' ? t('review.labelAiNotice') : t('review.labelNotice')} />
      {parsed.columns.length > 1 ? (
        <View style={styles.columns}>
          <Txt variant="label" tone="ink2">
            {t('review.columnTitle')}
          </Txt>
          <ChipRow style={styles.chipRow}>
            {parsed.columns.map((cl) => (
              <Chip key={cl.index} label={columnLabel(cl, t, grams)} selected={cl.index === col} onPress={() => setCol(cl.index)} />
            ))}
          </ChipRow>
        </View>
      ) : null}
      {needsQty ? (
        <NumberField label={t('review.servingQuantity')} help={t('review.servingQuantityHelp')} value={qty} onChange={setQty} suffix={basisUnit} decimals={1} />
      ) : null}
      <Button label={t('review.retake')} variant="text" icon={RotateCcw} onPress={() => router.back()} style={styles.retake} />
    </View>
  );

  if (!extraction) {
    return <View style={styles.pad}>{header}</View>;
  }

  return (
    <LogForm
      key={`${col}-${qty ?? ''}`}
      header={header}
      initial={{
        name: session.carry?.name ?? '',
        brand: session.carry?.brand ?? null,
        per100: extraction.per100,
        sources,
        basis: extraction.basis,
        ctx,
        dataSource: result.method === 'ai' ? 'label_ai' : 'label',
        isEstimated: false,
        foodSource: 'label',
        barcode: session.barcode,
        ingredientsText: parsed.ingredientsText,
        allergens: ingredients.allergens,
        additives: ingredients.additives.map((a) => a.code),
        photoUri: session.photoUri,
        bounded: extraction.boundedFields,
        saveAsFoodDefault: true,
        date: session.date,
        meal: session.meal,
      }}
    />
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, gap: 12, paddingBottom: 12 },
  pad: { paddingBottom: 24 },
  preview: { height: 220, overflow: 'hidden' },
  columns: { gap: 4 },
  chipRow: { paddingHorizontal: 0 },
  retake: { alignSelf: 'flex-start' },
});
