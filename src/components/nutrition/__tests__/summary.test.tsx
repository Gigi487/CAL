import { render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { ThemeProvider } from '@/theme';
import { NutrientTable } from '../NutrientTable';
import { MacroRows, NutrientGrid, RemainingPlate } from '../Summary';
import { DayJar } from '../DayJar';

jest.mock('@/stores/app', () => ({
  useAppStore: (sel: (s: unknown) => unknown) => sel({ settings: { weightUnit: 'kg', energyUnit: 'kcal' } }),
}));

const wrap = async (ui: ReactNode) => render(<ThemeProvider preference="dark">{ui}</ThemeProvider>);
const goals = { calories: 2400, protein: 130, carbs: 270, fat: 80, fiber: 30, waterMl: 2000, effectiveFrom: '1970-01-01' };

describe('Home summary components', () => {
  it('shows remaining kcal on the plate (1.850 / 2.400)', async () => {
    await wrap(<RemainingPlate consumed={1850} goal={2400} />);
    expect(screen.getByText('550')).toBeTruthy();
    expect(screen.getByText('kcal rimanenti')).toBeTruthy();
    expect(screen.getByText('77%')).toBeTruthy();
  });

  it('states an overshoot neutrally', async () => {
    await wrap(<RemainingPlate consumed={2600} goal={2400} />);
    expect(screen.getByText('200')).toBeTruthy();
    expect(screen.getByText("kcal oltre l'obiettivo")).toBeTruthy();
  });

  it('lists macros with consumed, goal and what is left', async () => {
    await wrap(<MacroRows totals={{ protein: 92, carbs: 210, fat: 71 }} goals={goals} />);
    expect(screen.getByText('Proteine')).toBeTruthy();
    expect(screen.getByText('mancano 38 g')).toBeTruthy();
    expect(screen.getByText('mancano 60 g')).toBeTruthy();
    expect(screen.getByText('mancano 9 g')).toBeTruthy();
  });

  it('marks partial sums and shows only the nutrients that are known', async () => {
    await wrap(<NutrientGrid totals={{ fiber: 18, sugars: 41, saturatedFat: 19, salt: 4.1, sodium: null, cholesterol: null }} partial={[{ fiber: 18 }, { fiber: null }]} />);
    expect(screen.getByText('≥ 18 g')).toBeTruthy();
    expect(screen.queryByText('–')).toBeNull();
    expect(screen.queryByText('Colesterolo')).toBeNull();
  });

  it('shows salt and sodium as two cells of the same strip', async () => {
    await wrap(<NutrientGrid totals={{ salt: 0.5, sodium: 200 }} />);
    expect(screen.getByLabelText('Sale, 0,5 g')).toBeTruthy();
    expect(screen.getByLabelText('Sodio, 200 mg')).toBeTruthy();
  });

  it('renders nothing when no secondary nutrient is known', async () => {
    await wrap(<NutrientGrid totals={{ energyKcal: 100 }} />);
    expect(screen.queryByText('Fibre')).toBeNull();
  });

  it('describes the jar for screen readers', async () => {
    await wrap(<DayJar proteinKcal={368} carbsKcal={840} fatKcal={639} targetKcal={2400} />);
    expect(screen.getByLabelText(/proteine 368 kcal, carboidrati 840 kcal, grassi 639 kcal, obiettivo 2400 kcal/)).toBeTruthy();
  });

  it('renders the nutrition table with provenance', async () => {
    await wrap(<NutrientTable values={{ energyKcal: 467, energyKj: 1960, fat: 17, protein: 6.6 }} sources={{ energyKcal: 'label', fat: 'label', protein: 'label' }} header="per 100 g" />);
    expect(screen.getByLabelText(/Grassi 17 g, Letto dall'etichetta/)).toBeTruthy();
  });
});
