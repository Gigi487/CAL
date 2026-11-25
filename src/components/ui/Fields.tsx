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
export function Field({ label, help, error, suffix, style, leading, flagged, multiline, ...rest }: FieldProps) {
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
            rest.onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            rest.onBlur?.(e);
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

/**
 * Numeric field accepting Italian and English notation ("12,5" / "12.5"). Keeps the
 * user's text while typing and reports a parsed number (or null when empty/invalid).
 */
export function NumberField({ value, onChange, decimals = 1, step = 1, min = 0, max = 100000, stepper, ...rest }: NumberFieldProps) {
  const { t } = useT();
  const { c } = useTheme();
  const [text, setText] = useState(fmt(value, decimals));
  const [seen, setSeen] = useState(value);
  // Follow external value changes (stepper, presets) without clobbering what the user types.
  if (seen !== value) {
    setSeen(value);
    if (parseLocaleNumber(text) !== value) setText(fmt(value, decimals));
  }

  const change = (s: string) => {
    const cleaned = s.replace(/[^0-9.,]/g, '');
    setText(cleaned);
    const n = parseLocaleNumber(cleaned);
    onChange(n == null ? null : Math.min(max, Math.max(min, n)));
  };
  const bump = (dir: 1 | -1) => {
    const next = Math.min(max, Math.max(min, Math.round(((value ?? 0) + dir * step) * 1000) / 1000));
    setText(fmt(next, decimals));
    onChange(next);
  };

  if (!stepper) return <Field {...rest} value={text} onChangeText={change} keyboardType="decimal-pad" inputMode="decimal" />;
  return (
    <View style={styles.stepperRow}>
      <Tap onPress={() => bump(-1)} accessibilityLabel={t('a11y.decrease')} style={[styles.stepBtn, { backgroundColor: c.surface2 }]} haptic="selection">
        <Minus size={20} color={c.ink} />
      </Tap>
      <Field {...rest} style={[styles.flex, rest.style]} value={text} onChangeText={change} keyboardType="decimal-pad" inputMode="decimal" />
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
