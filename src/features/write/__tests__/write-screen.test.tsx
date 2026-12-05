import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/theme';
import { createTestDatabase } from '@/database/__tests__/test-db';
import type { Repositories } from '@/database/repositories';
import { seedGenericFoods } from '@/database/seed';
import { todayKey } from '@/utils/date';

jest.mock('@/database/client', () => ({ repos: {}, db: {} }));
const mockRouter = { push: jest.fn(), navigate: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => true) };
jest.mock('expo-router', () => ({ router: mockRouter, useLocalSearchParams: () => ({ meal: 'lunch' }) }));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const client = require('@/database/client') as { repos: Repositories };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const WriteScreen = require('@/app/write').default as () => React.JSX.Element;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { useAppStore } = require('@/stores/app') as typeof import('@/stores/app');

const TODAY = todayKey();

beforeAll(async () => {
  const { repos } = await createTestDatabase();
  Object.assign(client.repos, repos);
  repos.profile.ensureUser();
  repos.profile.updateSettings({ onboarded: true });
  seedGenericFoods(repos);
  useAppStore.setState({ settings: repos.profile.getSettings(), selectedDate: TODAY });
});

const renderWrite = async () =>
  render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 412, height: 915 }, insets: { top: 24, left: 0, right: 0, bottom: 24 } }}>
      <ThemeProvider preference="dark">
        <WriteScreen />
      </ThemeProvider>
    </SafeAreaProvider>,
  );

describe('Scrivi cosa hai mangiato', () => {
  it('legge la frase, impara la correzione e aggiunge le voci al pasto', async () => {
    await renderWrite();
    await fireEvent.changeText(screen.getByLabelText('Scrivi cosa hai mangiato'), "a pranzo pasta e un po' d'olio");

    await waitFor(() => expect(screen.getByText('Pasta di semola (cotta)')).toBeTruthy());
    expect(screen.getByText("Olio extravergine d'oliva")).toBeTruthy();
    expect(screen.getByText('Molto calorico: controlla la quantità.')).toBeTruthy();

    // The oil row is the second grams field: 8 g instead of Cal's 5.
    await fireEvent.changeText(screen.getAllByLabelText('Grammi')[1]!, '8');
    await fireEvent.press(screen.getByText('Aggiungi a Pranzo'));

    const lunch = client.repos.diary.getDay(TODAY).meals.find((m) => m.type === 'lunch')!;
    expect(lunch.entries.map((e) => [e.name, e.amount, e.unit, e.isEstimated])).toEqual([
      ['Pasta di semola (cotta)', expect.any(Number), 'g', true],
      ["Olio extravergine d'oliva", 8, 'g', false],
    ]);
    const oil = client.repos.foods.findBySourceRef('generic', "generic:Olio extravergine d'oliva")!;
    expect(client.repos.rules.load().vague.get(`poco|${oil.id}`)).toBe(8);
    expect(mockRouter.back).toHaveBeenCalled();
  });

  it("aperta da un link, dopo l'aggiunta torna alla Home invece di restare sulle righe", async () => {
    mockRouter.canGoBack.mockReturnValueOnce(false);
    mockRouter.back.mockClear();
    await renderWrite();
    await fireEvent.changeText(screen.getByLabelText('Scrivi cosa hai mangiato'), 'una mela');
    await waitFor(() => expect(screen.getByText('Aggiungi a Pranzo')).toBeTruthy());
    await fireEvent.press(screen.getByText('Aggiungi a Pranzo'));
    expect(mockRouter.back).not.toHaveBeenCalled();
    expect(mockRouter.replace).toHaveBeenCalledWith('/');
  });

  it('senza alimenti riconosciuti offre la ricerca con la frase', async () => {
    await renderWrite();
    await fireEvent.changeText(screen.getByLabelText('Scrivi cosa hai mangiato'), 'boh');
    await waitFor(() => expect(screen.getByText('Cerca nel database')).toBeTruthy());
    await fireEvent.press(screen.getByText('Cerca nel database'));
    expect(mockRouter.replace).toHaveBeenCalledWith({ pathname: '/add', params: expect.objectContaining({ q: 'boh', meal: 'lunch' }) });
  });
});
