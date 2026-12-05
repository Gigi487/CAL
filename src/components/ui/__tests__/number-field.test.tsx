import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { Text } from 'react-native';
import { ThemeProvider } from '@/theme';
import { NumberField } from '../Fields';

jest.mock('@/stores/app', () => ({
  useAppStore: (sel: (s: unknown) => unknown) => sel({ settings: { weightUnit: 'kg', energyUnit: 'kcal' } }),
}));

/** The weight sheet's field: 20–900 kg, one decimal, with stepper. */
function WeightField({ onValue }: { onValue: (v: number | null) => void }) {
  const [value, setValue] = useState<number | null>(null);
  return (
    <ThemeProvider preference="dark">
      <NumberField
        value={value}
        onChange={(v) => {
          setValue(v);
          onValue(v);
        }}
        stepper
        step={0.1}
        decimals={1}
        min={20}
        max={900}
        suffix="kg"
        accessibilityLabel="Peso"
      />
    </ThemeProvider>
  );
}

/** A sentence row's grams: the row always has an amount, so an empty field is ignored. */
function RowGrams({ preset }: { preset?: number }) {
  const [value, setValue] = useState(5);
  return (
    <ThemeProvider preference="dark">
      <NumberField value={value} onChange={(n) => n != null && n > 0 && setValue(n)} decimals={1} max={5000} suffix="g" accessibilityLabel="Grammi" />
      {preset ? <Text onPress={() => setValue(preset)}>Tanto</Text> : null}
      <Text>{`conta ${value}`}</Text>
    </ThemeProvider>
  );
}

describe('NumberField', () => {
  it('stays empty while the user retypes, when the parent keeps its value', async () => {
    await render(<RowGrams />);
    const input = screen.getByLabelText('Grammi');
    await act(async () => fireEvent.changeText(input, ''));
    // The parent still counts 5 g, but the field must not put "5" back under the user's finger.
    expect(input.props.value).toBe('');
    await act(async () => fireEvent.changeText(input, '8'));
    expect(input.props.value).toBe('8');
    expect(screen.getByText('conta 8')).toBeTruthy();
  });

  it('shows the kept value again when the user leaves the field empty', async () => {
    await render(<RowGrams />);
    const input = screen.getByLabelText('Grammi');
    await act(async () => fireEvent.changeText(input, ''));
    await act(async () => fireEvent(input, 'blur'));
    expect(input.props.value).toBe('5');
  });

  it('follows an outside change after the user typed', async () => {
    await render(<RowGrams preset={7.5} />);
    const input = screen.getByLabelText('Grammi');
    await act(async () => fireEvent.changeText(input, '8'));
    await act(async () => fireEvent.press(screen.getByText('Tanto')));
    expect(input.props.value).toBe('7,5');
  });

  it('lets the user type a value digit by digit without jumping to the minimum', async () => {
    const values: (number | null)[] = [];
    await render(<WeightField onValue={(v) => values.push(v)} />);
    const input = screen.getByLabelText('Peso');
    await act(async () => fireEvent.changeText(input, '7'));
    expect(input.props.value).toBe('7');
    await act(async () => fireEvent.changeText(input, '72'));
    await act(async () => fireEvent.changeText(input, '72,'));
    await act(async () => fireEvent.changeText(input, '72,4'));
    expect(input.props.value).toBe('72,4');
    // "7" is below the minimum: reported as not valid yet, never replaced by 20.
    expect(values).toEqual([null, 72, 72, 72.4]);
  });

  it('explains an out-of-range value once the field is left', async () => {
    await render(<WeightField onValue={() => undefined} />);
    const input = screen.getByLabelText('Peso');
    await act(async () => fireEvent.changeText(input, '7'));
    expect(screen.queryByText('Inserisci un valore tra 20 e 900')).toBeNull();
    await act(async () => fireEvent(input, 'blur'));
    expect(screen.getByText('Inserisci un valore tra 20 e 900')).toBeTruthy();
    expect(input.props.value).toBe('7');
  });

  it('steps from the typed value when it is out of range', async () => {
    const values: (number | null)[] = [];
    await render(<WeightField onValue={(v) => values.push(v)} />);
    const input = screen.getByLabelText('Peso');
    await act(async () => fireEvent.changeText(input, '7'));
    await act(async () => fireEvent.press(screen.getByLabelText('Aumenta')));
    expect(values[values.length - 1]).toBe(20.1);
  });
});
