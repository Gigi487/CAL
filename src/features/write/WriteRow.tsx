import { ArrowLeftRight, Search, X } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useFormat } from '@/hooks/useFormat';
import { useT } from '@/i18n';
import { useTheme } from '@/theme';
import { Button, Chip, IconButton, NumberField, Tap, Txt } from '@/components/ui';
import { CHIPS, isHeavyEstimate, rowKcal, textFoodName, type Chip as ChipKey, type DraftRow } from './draft';

export interface WriteRowProps {
  row: DraftRow;
  /** Name, item count and energy of a pasto abituale row. */
  template?: { name: string; count: number; kcal: number } | null;
  onChip: (chip: ChipKey) => void;
  onTyped: (amount: number) => void;
  onChangeFood: () => void;
  onRemove: () => void;
}

/**
 * One food to confirm: what Cal found, how much (≈ when guessed) and its energy.
 * Estimates offer poco / normale / tanto and the grams; only the estimates that weigh
 * (very caloric foods) are highlighted.
 */
export function WriteRow({ row, template, onChip, onTyped, onChangeFood, onRemove }: WriteRowProps) {
  const { c } = useTheme();
  const { t, lang } = useT();
  const { num, energy } = useFormat();
  const removeButton = <IconButton icon={X} label={`${t('write.remove')}: ${row.written}`} color={c.ink2} size={40} onPress={onRemove} />;
  const written = `«${row.written}»`;

  if (row.template) {
    const e = energy(template?.kcal ?? 0);
    return (
      <View style={[styles.row, { borderBottomColor: c.lineSoft }]}>
        <View style={styles.head}>
          <View style={styles.flex}>
            <Txt variant="bodyStrong" numberOfLines={2}>
              {template?.name ?? row.template.name}
            </Txt>
            <Txt variant="caption" tone="ink2">
              {t('write.template', { count: template?.count ?? 0 })}
            </Txt>
          </View>
          <Txt variant="body" tabular>{`${e.value} ${e.unit}`}</Txt>
          {removeButton}
        </View>
      </View>
    );
  }

  if (row.water) {
    return (
      <View style={[styles.row, { borderBottomColor: c.lineSoft }]}>
        <View style={styles.head}>
          <View style={styles.flex}>
            <Txt variant="bodyStrong">{t('nutrients.water')}</Txt>
            <Txt variant="caption" tone="ink2" numberOfLines={1}>
              {`${written} · ${t('write.water')}`}
            </Txt>
          </View>
          <NumberField value={Math.round(row.amount)} onChange={(n) => n != null && n > 0 && onTyped(n)} decimals={0} max={5000} suffix="ml" style={styles.amount} accessibilityLabel={t('write.millilitres')} />
          {removeButton}
        </View>
      </View>
    );
  }

  const food = row.food;
  if (!food) {
    return (
      <View style={[styles.row, { borderBottomColor: c.lineSoft }]}>
        <View style={styles.head}>
          <View style={styles.flex}>
            <Txt variant="bodyStrong" numberOfLines={2}>
              {written}
            </Txt>
            <Txt variant="caption" tone="ink2">
              {t('write.notFound')}
            </Txt>
          </View>
          {removeButton}
        </View>
        <Button label={t('write.search', { query: row.written })} variant="tonal" icon={Search} onPress={onChangeFood} style={styles.alignStart} />
      </View>
    );
  }

  const unit = food.basis === '100ml' ? 'ml' : 'g';
  const heavy = isHeavyEstimate(row);
  const e = energy(rowKcal(row));
  const how = [written, row.via === 'alias' ? t('write.learned') : null].filter(Boolean).join(' · ');
  return (
    <View style={[styles.row, { borderBottomColor: c.lineSoft }, heavy ? { borderLeftColor: c.warning, borderLeftWidth: 3, paddingLeft: 17 } : null]}>
      <View style={styles.head}>
        <Tap onPress={onChangeFood} scale={1} ripple={false} style={styles.flex} accessibilityLabel={`${t('write.change')}: ${textFoodName(food, lang)}`}>
          <Txt variant="bodyStrong" numberOfLines={2}>
            {textFoodName(food, lang)}
          </Txt>
          <Txt variant="caption" tone="ink2" numberOfLines={1}>
            {how}
          </Txt>
        </Tap>
        <View style={styles.figures}>
          <Txt variant="bodyStrong" tabular color={heavy ? c.warning : undefined}>
            {`${row.estimated ? '≈ ' : ''}${num(row.amount, 1)} ${unit}`}
          </Txt>
          <Txt variant="caption" tone="ink2" tabular>{`${e.value} ${e.unit}`}</Txt>
        </View>
      </View>
      {heavy ? (
        <Txt variant="caption" color={c.warning}>
          {t('write.heavy')}
        </Txt>
      ) : null}
      {/* The chips stay on one line: when they and the grams don't fit side by side, the
          grams and the row actions move under them as a group, kept under the amount. */}
      <View style={styles.controls}>
        {row.guessed ? (
          <View style={styles.chips}>
            {CHIPS.map((k) => (
              <Chip key={k} label={t(`write.chips.${k}`)} selected={row.chip === k} onPress={() => onChip(k)} />
            ))}
          </View>
        ) : null}
        <View style={styles.amountGroup}>
          <NumberField
            value={Math.round(row.amount * 10) / 10}
            onChange={(n) => n != null && n > 0 && onTyped(n)}
            decimals={1}
            max={5000}
            suffix={unit}
            style={styles.amount}
            accessibilityLabel={unit === 'ml' ? t('write.millilitres') : t('write.grams')}
          />
          <IconButton icon={ArrowLeftRight} label={`${t('write.change')}: ${textFoodName(food, lang)}`} color={c.ink2} size={40} onPress={onChangeFood} />
          {removeButton}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: 20, paddingVertical: 12, gap: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1 },
  figures: { alignItems: 'flex-end' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  amountGroup: { flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 'auto' },
  chips: { flexDirection: 'row', gap: 6, flexShrink: 1, flexWrap: 'wrap' },
  amount: { width: 104 },
  alignStart: { alignSelf: 'flex-start' },
});
