import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/theme';
import { usePastDayStore } from '@/stores/past-day';
import { addDays, todayKey } from '@/utils/date';
import { LogForm, type LogFormInitial } from '../LogForm';

jest.mock('@/database/client', () => ({ repos: {}, db: {} }));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), dismissTo: jest.fn() } }));
jest.mock('@/stores/app', () => ({
  useAppStore: Object.assign((sel: (s: unknown) => unknown) => sel({ settings: { weightUnit: 'kg', energyUnit: 'kcal', saveFoodPhotos: false } }), {
    getState: () => ({ settings: { saveFoodPhotos: false }, setDate: jest.fn() }),
  }),
}));
const mockSave = jest.fn(() => Promise.resolve());
jest.mock('../save', () => ({ saveScannedFood: (...args: unknown[]) => mockSave(...(args as [])) }));

const base: LogFormInitial = {
  name: 'Biscotti',
  per100: { energyKcal: 400, protein: 900, carbs: 10, fat: 5 },
  sources: { energyKcal: 'label', protein: 'label', carbs: 'label', fat: 'label' },
  basis: '100g',
  ctx: { basis: '100g', servingAmount: 30 },
  dataSource: 'label',
  isEstimated: false,
  foodSource: 'label',
  date: todayKey(),
  meal: 'lunch',
};

const wrap = async (initial: LogFormInitial) =>
  render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 412, height: 915 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <ThemeProvider preference="dark">
        <LogForm initial={initial} />
      </ThemeProvider>
    </SafeAreaProvider>,
  );

describe('Scanner confirmation form', () => {
  beforeEach(() => mockSave.mockClear());

  it('flags an impossible value and requires explicit confirmation before saving', async () => {
    await wrap(base);
    expect(screen.getByText('Valori da controllare')).toBeTruthy();
    expect(screen.getByText(/Proteine: 900 g su 100 g non è possibile/)).toBeTruthy();
    const add = screen.getByTestId('add-to-diary');
    expect(add.props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(screen.getByText('Ho controllato, i valori sono corretti'));
    expect(screen.getByTestId('add-to-diary').props.accessibilityState?.disabled).toBe(false);
  });

  it('does not silently correct the value', async () => {
    await wrap(base);
    expect(screen.getByDisplayValue('900')).toBeTruthy();
  });

  it('saves a coherent label with the chosen portion', async () => {
    await wrap({ ...base, per100: { energyKcal: 467, protein: 6.6, carbs: 69, sugars: 24, fat: 17, saturatedFat: 8.1, fiber: 3.5, salt: 0.58 } });
    expect(screen.queryByText('Valori da controllare')).toBeNull();
    await fireEvent.press(screen.getByTestId('add-to-diary'));
    await Promise.resolve();
    expect(mockSave).toHaveBeenCalledTimes(1);
    const arg = (mockSave.mock.calls[0] as unknown[])[0] as { amount: number; unit: string; dataSource: string };
    expect(arg.unit).toBe('serving');
    expect(arg.amount).toBe(1);
    expect(arg.dataSource).toBe('label');
  });

  it('asks before adding to a previous day and saves only once confirmed', async () => {
    const coherent = { energyKcal: 467, protein: 6.6, carbs: 69, sugars: 24, fat: 17, saturatedFat: 8.1, fiber: 3.5, salt: 0.58 };
    await wrap({ ...base, per100: coherent, date: addDays(todayKey(), -2) });
    await fireEvent.press(screen.getByTestId('add-to-diary'));
    await Promise.resolve();
    expect(mockSave).not.toHaveBeenCalled();
    expect(usePastDayStore.getState().request?.date).toBe(addDays(todayKey(), -2));
    usePastDayStore.getState().settle(true);
    await Promise.resolve();
    await Promise.resolve();
    expect(mockSave).toHaveBeenCalledTimes(1);
  });
});
