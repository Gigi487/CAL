import { StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { useFormat } from '@/hooks/useFormat';
import { availableUnits, convertAmount, toBaseQuantity } from '@/services/nutrition/portions';
import type { PortionContext, PortionUnit } from '@/types/domain';
import { Chip, ChipRow, NumberField, Txt } from '@/components/ui';
import { useTheme } from '@/theme';

export interface QuickPortion {
  label: string;
  amount: number;
  unit: PortionUnit;
}

const DEFAULT_FOR: Partial<Record<PortionUnit, number>> = { g: 100, ml: 100, serving: 1, piece: 1, package: 1, tbsp: 1, tsp: 1, cup: 1 };

const nice = (v: number) => Math.abs(v * 4 - Math.round(v * 4)) < 0.02;

/**
 * Quantity + unit with smart portion adjustment: grams, millilitres, servings,
 * pieces, packages, tablespoons, teaspoons. Switching unit keeps the same amount of
 * food when the result is a readable number, otherwise starts from a sensible default.
 */
export function PortionPicker({
  ctx,
  amount,
  unit,
  onChange,
  quick = [],
}: {
  ctx: PortionContext;
  amount: number | null;
  unit: PortionUnit;
  onChange: (amount: number | null, unit: PortionUnit) => void;
  quick?: QuickPortion[];
}) {
  const { t } = useT();
  const { c } = useTheme();
  const { unitLabel, num } = useFormat();
  const units = availableUnits(ctx);
  const conv = amount != null ? toBaseQuantity(amount, unit, ctx) : null;
  const baseUnit = ctx.basis === '100ml' ? 'ml' : 'g';

  const switchUnit = (next: PortionUnit) => {
    if (next === unit) return;
    const converted = amount != null ? convertAmount(amount, unit, next, ctx) : null;
    if (converted != null && converted > 0 && (next === 'g' || next === 'ml' ? true : nice(converted))) {
      onChange(next === 'g' || next === 'ml' ? Math.round(converted) : Math.round(converted * 4) / 4, next);
    } else {
      onChange(DEFAULT_FOR[next] ?? 1, next);
    }
  };

  const step = unit === 'g' || unit === 'ml' ? 10 : unit === 'serving' || unit === 'piece' || unit === 'package' ? 0.5 : 1;

  return (
    <View style={styles.wrap}>
      <NumberField
        value={amount}
        onChange={(v) => onChange(v, unit)}
        stepper
        step={step}
        decimals={2}
        max={unit === 'g' || unit === 'ml' ? 5000 : 100}
        suffix={unitLabel(unit, amount ?? 0, ctx.servingLabel)}
        style={styles.field}
        accessibilityLabel={t('common.quantity')}
      />
      {conv && unit !== baseUnit ? (
        <Txt variant="bodySmall" tone="ink2" tabular style={styles.hint}>
          = {num(conv.baseQuantity)} {baseUnit}
          {conv.approximate ? ` · ${t('food.approximate')}` : ''}
        </Txt>
      ) : null}
      <ChipRow bleed={20}>
        {units.map((u) => (
          <Chip key={u} label={u === 'serving' && ctx.servingLabel ? ctx.servingLabel : unitLabel(u, 2)} selected={u === unit} onPress={() => switchUnit(u)} />
        ))}
      </ChipRow>
      {quick.length > 0 ? (
        <ChipRow bleed={20}>
          {quick.map((q) => (
            <Chip
              key={`${q.label}-${q.amount}-${q.unit}`}
              label={q.label}
              selected={amount === q.amount && unit === q.unit}
              onPress={() => onChange(q.amount, q.unit)}
              dotColor={c.semola}
            />
          ))}
        </ChipRow>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  field: { flex: 1 },
  hint: { paddingHorizontal: 64, marginTop: 2 },
});
