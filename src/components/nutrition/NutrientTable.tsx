import { StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { useState } from 'react';
import { useT } from '@/i18n';
import { useFormat } from '@/hooks/useFormat';
import { useTheme } from '@/theme';
import type { EntrySource, NutrientKey, NutrientValues, ValueSources } from '@/types/domain';
import { parseLocaleNumber } from '@/utils/text';
import { ProvenanceMark, Txt } from '@/components/ui';

const ROWS: { key: NutrientKey; unit: 'kcal' | 'kJ' | 'g' | 'mg'; indent?: boolean; optional?: boolean }[] = [
  { key: 'energyKcal', unit: 'kcal' },
  { key: 'energyKj', unit: 'kJ', indent: true },
  { key: 'fat', unit: 'g' },
  { key: 'saturatedFat', unit: 'g', indent: true },
  { key: 'carbs', unit: 'g' },
  { key: 'sugars', unit: 'g', indent: true },
  { key: 'fiber', unit: 'g' },
  { key: 'protein', unit: 'g' },
  { key: 'salt', unit: 'g' },
  { key: 'sodium', unit: 'mg', optional: true },
  { key: 'cholesterol', unit: 'mg', optional: true },
];

export interface NutrientTableProps {
  values: NutrientValues;
  sources?: ValueSources;
  /** Default provenance when a value has no per-field source. */
  defaultSource?: EntrySource | null;
  header: string;
  /** Optional second column (e.g. the chosen quantity). */
  second?: { header: string; values: NutrientValues };
  editable?: boolean;
  onChange?: (key: NutrientKey, value: number | null) => void;
  flagged?: ReadonlySet<NutrientKey>;
  bounded?: readonly NutrientKey[];
  style?: StyleProp<ViewStyle>;
}

function EditCell({ value, onChange, flagged, unit, label }: { value: number | null | undefined; onChange: (v: number | null) => void; flagged: boolean; unit: string; label: string }) {
  const { c, type, radius } = useTheme();
  const [text, setText] = useState(value == null ? '' : String(value).replace('.', ','));
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    if (parseLocaleNumber(text) !== (value ?? null)) setText(value == null ? '' : String(value).replace('.', ','));
  }
  return (
    <View style={[styles.editBox, { borderColor: flagged ? c.warning : c.line, borderWidth: flagged ? 2 : 1, borderRadius: radius.sm, backgroundColor: c.surface1 }]}>
      <TextInput
        value={text}
        onChangeText={(s) => {
          const cleaned = s.replace(/[^0-9.,]/g, '');
          setText(cleaned);
          onChange(parseLocaleNumber(cleaned));
        }}
        keyboardType="decimal-pad"
        inputMode="decimal"
        placeholder="–"
        placeholderTextColor={c.ink3}
        selectionColor={c.semola}
        accessibilityLabel={`${label} (${unit})`}
        maxFontSizeMultiplier={1.5}
        style={[type.bodyStrong, styles.editInput, { color: c.ink, fontVariant: ['tabular-nums'] }]}
      />
      <Txt variant="caption" tone="ink2">
        {unit}
      </Txt>
    </View>
  );
}

/**
 * Nutrition table in the order of the EU declaration. The rightmost column is a
 * fixed rail of provenance marks, so where a number comes from is readable at a
 * glance and without colour.
 */
export function NutrientTable({ values, sources = {}, defaultSource = null, header, second, editable, onChange, flagged, bounded = [], style }: NutrientTableProps) {
  const { c } = useTheme();
  const { t } = useT();
  const { grams, num } = useFormat();
  const fmt = (v: number | null | undefined, unit: string, key: NutrientKey) => {
    if (v == null) return '–';
    const prefix = bounded.includes(key) && v === 0 ? '< ' : '';
    const body = unit === 'g' ? grams(v) : num(v);
    return `${prefix}${body}`;
  };
  return (
    <View style={style}>
      <View style={[styles.row, styles.head, { borderBottomColor: c.ink }]}>
        <Txt variant="caption" tone="ink2" style={styles.name}>
          {' '}
        </Txt>
        <Txt variant="caption" tone="ink2" align="right" style={styles.value}>
          {header}
        </Txt>
        {second ? (
          <Txt variant="caption" tone="ink2" align="right" style={styles.value}>
            {second.header}
          </Txt>
        ) : null}
        <Txt variant="caption" tone="ink2" align="right" numberOfLines={1} style={styles.mark}>
          {t('sources.column')}
        </Txt>
      </View>
      {ROWS.map((r) => {
        const v = values[r.key];
        if (r.optional && v == null && !editable) return null;
        const isFlagged = flagged?.has(r.key) ?? false;
        const src = sources[r.key] ?? (v != null ? defaultSource : null);
        const label = r.key === 'energyKj' ? '' : t(`nutrients.${r.key}`);
        return (
          <View
            key={r.key}
            style={[styles.row, { borderBottomColor: c.lineSoft, backgroundColor: isFlagged && !editable ? c.warningSoft : 'transparent' }]}
            accessible={!editable}
            accessibilityLabel={`${t(`nutrients.${r.key}`)} ${fmt(v, r.unit, r.key)} ${r.unit}${src ? `, ${t(`sources.${src}`)}` : ''}`}
          >
            <Txt variant={r.indent ? 'bodySmall' : 'bodyStrong'} tone={r.indent ? 'ink2' : 'ink'} style={[styles.name, r.indent ? styles.indent : null]} numberOfLines={1}>
              {label}
            </Txt>
            {editable && onChange ? (
              <View style={styles.value}>
                <EditCell value={v} onChange={(nv) => onChange(r.key, nv)} flagged={isFlagged} unit={r.unit} label={t(`nutrients.${r.key}`)} />
              </View>
            ) : (
              <Txt variant={r.indent ? 'bodySmall' : 'bodyStrong'} tone={r.indent ? 'ink2' : 'ink'} tabular align="right" style={styles.value} numberOfLines={1}>
                {fmt(v, r.unit, r.key)} <Txt variant="caption" tone="ink2">{r.unit}</Txt>
              </Txt>
            )}
            {second ? (
              <Txt variant={r.indent ? 'bodySmall' : 'bodyStrong'} tone={r.indent ? 'ink2' : 'ink'} tabular align="right" style={styles.value} numberOfLines={1}>
                {fmt(second.values[r.key], r.unit, r.key)}
              </Txt>
            ) : null}
            <View style={styles.mark}>
              <ProvenanceMark source={src} color={isFlagged ? c.warning : c.ink2} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Explains the line forms used as provenance marks. */
export function ProvenanceLegend({ sources, style }: { sources: EntrySource[]; style?: StyleProp<ViewStyle> }) {
  const { t } = useT();
  const unique = [...new Set(sources)];
  if (unique.length === 0) return null;
  return (
    <View style={[styles.legend, style]}>
      {unique.map((s) => (
        <View key={s} style={styles.legendItem}>
          <ProvenanceMark source={s} />
          <Txt variant="caption" tone="ink2">
            {t(`sources.${s}`)}
          </Txt>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 44, borderBottomWidth: StyleSheet.hairlineWidth, gap: 10, paddingHorizontal: 4 },
  head: { minHeight: 32, borderBottomWidth: 2 },
  name: { flex: 1 },
  indent: { paddingLeft: 14 },
  value: { width: 96 },
  mark: { width: 46, alignItems: 'flex-end' },
  editBox: { flexDirection: 'row', alignItems: 'center', height: 40, paddingHorizontal: 8, gap: 4 },
  editInput: { flex: 1, paddingVertical: 0, textAlign: 'right' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
