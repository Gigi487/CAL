import { Minus, Plus } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { StyleSheet, Switch, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { useT } from '@/i18n';
import { useTheme } from '@/theme';
import { parseLocaleNumber } from '@/utils/text';
import { Tap } from './Tap';
import { Txt } from './Txt';

export interface FieldProps extends Omit<TextInputProps, 'style' | 'onChange'> {
  label?: string;
  help?: string;
  error?: string | null;
  suffix?: string;
  style?: StyleProp<ViewStyle>;
  leading?: ReactNode;
  flagged?: boolean;
}

/** Outlined Material text field with label above, help/error below. */
export function Field({ label, help, error, suffix, style, leading, flagged, multiline, onFocus, onBlur, ...rest }: FieldProps) {
  const { c, radius, type } = useTheme();
  const [focused, setFocused] = useState(false);
  const border = error ? c.error : flagged ? c.warning : focused ? c.semola : c.line;
  return (
    <View style={style}>
      {label ? (
        <Txt variant="label" tone="ink2" style={styles.label}>
          {label}
        </Txt>
      ) : null}
      <View
        style={[
          styles.box,
          { borderColor: border, borderWidth: focused || error || flagged ? 2 : 1, borderRadius: radius.md, backgroundColor: c.surface1, minHeight: multiline ? 96 : 52 },
        ]}
      >
        {leading}
        <TextInput
          placeholderTextColor={c.ink3}
          selectionColor={c.semola}
          cursorColor={c.semola}
          multiline={multiline}
          maxFontSizeMultiplier={1.6}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[type.body, styles.input, { color: c.ink, textAlignVertical: multiline ? 'top' : 'center', paddingTop: multiline ? 12 : 0 }]}
          accessibilityLabel={label}
          {...rest}
        />
        {suffix ? (
          <Txt variant="body" tone="ink2" style={styles.suffix}>
            {suffix}
          </Txt>
        ) : null}
      </View>
      {error ? (
        <Txt variant="caption" color={c.error} style={styles.help}>
          {error}
        </Txt>
      ) : help ? (
        <Txt variant="caption" tone="ink2" style={styles.help}>
          {help}
        </Txt>
      ) : null}
    </View>
  );
}

export interface NumberFieldProps extends Omit<FieldProps, 'value' | 'onChangeText' | 'keyboardType'> {
  value: number | null;
  onChange: (value: number | null) => void;
  decimals?: number;
  step?: number;
  min?: number;
  max?: number;
  stepper?: boolean;
}

const fmt = (v: number | null, decimals: number) =>
  v == null ? '' : String(Math.round(v * 10 ** decimals) / 10 ** decimals).replace('.', ',');

// A trailing separator ("72," while typing the decimal) still means 72.
const parseTyped = (s: string) => parseLocaleNumber(s.replace(/[.,]$/, ''));

/**
 * Numeric field accepting Italian and English notation ("12,5" / "12.5"). Keeps the
 * user's text while typing and reports a parsed number, or null when the text is empty,
 * invalid or outside [min, max]. It never clamps what is being typed: clamping on every
 * keystroke turned the first digit of "72" into the minimum (20) before the second could
 * be entered. An out-of-range value is explained under the field once the user leaves it.
 * A parent may ignore null and keep its value (a food row always has an amount): the
 * emptied field then stays empty while the user types the new number, and shows the
 * kept value again if the user leaves it empty.
 */
export function NumberField({ value, onChange, decimals = 1, step = 1, min = 0, max = 100000, stepper, error, onFocus, onBlur, ...rest }: NumberFieldProps) {
  const { t } = useT();
  const { c } = useTheme();
  const [text, setText] = useState(fmt(value, decimals));
  const [prevValue, setPrevValue] = useState(value);
  // What the field last reported, until the parent's value moves: its echo is not an external change.
  const [reported, setReported] = useState<number | null | undefined>(undefined);
  const [left, setLeft] = useState(false);
  // Follow external value changes (stepper, presets, chips) without clobbering what the user
  // types. Comparing with the previous value, not with what was reported, keeps an emptied
  // field empty when the parent ignores the null: its value has not moved.
  if (prevValue !== value) {
    setPrevValue(value);
    setReported(undefined);
    if (value !== reported && parseTyped(text) !== value) setText(fmt(value, decimals));
  }

  const parsed = parseTyped(text);
  const outOfRange = parsed != null && (parsed < min || parsed > max);
  const rangeError = left && outOfRange ? t('validation.range', { min: fmt(min, decimals), max: fmt(max, decimals) }) : null;

  const change = (s: string) => {
    const cleaned = s.replace(/[^0-9.,]/g, '');
    setText(cleaned);
    const n = parseTyped(cleaned);
    const next = n != null && n >= min && n <= max ? n : null;
    // Remember what we reported so the parent's echo does not overwrite the typed text.
    setReported(next);
    onChange(next);
  };
  const bump = (dir: 1 | -1) => {
    const base = value ?? (parsed != null ? Math.min(max, Math.max(min, parsed)) : min);
    const next = Math.min(max, Math.max(min, Math.round((base + dir * step) * 1000) / 1000));
    setText(fmt(next, decimals));
    setReported(next);
    onChange(next);
  };
  const fieldProps = {
    ...rest,
    value: text,
    onChangeText: change,
    keyboardType: 'decimal-pad' as const,
    inputMode: 'decimal' as const,
    error: error ?? rangeError,
    onFocus: (e: Parameters<NonNullable<FieldProps['onFocus']>>[0]) => {
      setLeft(false);
      onFocus?.(e);
    },
    onBlur: (e: Parameters<NonNullable<FieldProps['onBlur']>>[0]) => {
      setLeft(true);
      // Left empty while the parent kept its value: show the amount that still counts.
      if (parsed == null && value != null) setText(fmt(value, decimals));
      onBlur?.(e);
    },
  };

  if (!stepper) return <Field {...fieldProps} />;
  return (
    // Buttons line up with the input box: below a label (bottom edge) or above a message (top edge).
    <View style={[styles.stepperRow, { alignItems: rest.label ? 'flex-end' : 'flex-start' }]}>
      <Tap onPress={() => bump(-1)} accessibilityLabel={t('a11y.decrease')} style={[styles.stepBtn, { backgroundColor: c.surface2 }]} haptic="selection">
        <Minus size={20} color={c.ink} />
      </Tap>
      <Field {...fieldProps} style={[styles.flex, rest.style]} />
      <Tap onPress={() => bump(1)} accessibilityLabel={t('a11y.increase')} style={[styles.stepBtn, { backgroundColor: c.surface2 }]} haptic="selection">
        <Plus size={20} color={c.ink} />
      </Tap>
    </View>
  );
}

export function ToggleRow({ label, help, value, onChange, disabled }: { label: string; help?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const { c } = useTheme();
  return (
    <Tap onPress={() => onChange(!value)} disabled={disabled} accessibilityRole="switch" accessibilityState={{ checked: value }} style={styles.toggleRow} scale={1}>
      <View style={styles.flex}>
        <Txt variant="bodyStrong">{label}</Txt>
        {help ? (
          <Txt variant="bodySmall" tone="ink2">
            {help}
          </Txt>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ false: c.surface3, true: c.semola }}
        thumbColor={value ? c.onAccent : c.ink2}
        accessibilityLabel={label}
      />
    </Tap>
  );
}

export interface SegmentedProps<T extends string> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  style?: StyleProp<ViewStyle>;
}

/** Material segmented buttons. */
export function Segmented<T extends string>({ options, value, onChange, style }: SegmentedProps<T>) {
  const { c, radius } = useTheme();
  return (
    <View style={[styles.segmented, { borderColor: c.line, borderRadius: radius.pill }, style]} accessibilityRole="tablist">
      {options.map((o, i) => {
        const selected = o.value === value;
        return (
          <Tap
            key={o.value}
            onPress={() => onChange(o.value)}
            haptic="selection"
            scale={1}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={o.label}
            style={[
              styles.segment,
              {
                backgroundColor: selected ? c.accentSoft : 'transparent',
                borderLeftWidth: i === 0 ? 0 : StyleSheet.hairlineWidth * 2,
                borderColor: c.line,
              },
            ]}
          >
            <Txt variant="label" color={selected ? c.semolaText : c.ink} numberOfLines={1}>
              {o.label}
            </Txt>
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { marginBottom: 6 },
  box: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14 },
  input: { flex: 1, minHeight: 48, paddingVertical: 0 },
  suffix: { marginLeft: 8 },
  help: { marginTop: 6 },
  stepperRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  stepBtn: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  flex: { flex: 1 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 64, paddingHorizontal: 20, paddingVertical: 8 },
  segmented: { flexDirection: 'row', borderWidth: 1, overflow: 'hidden', height: 44 },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
});
