import { act, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ThemeProvider } from '@/theme';
import { createTestDatabase } from '@/database/__tests__/test-db';
import type { Repositories } from '@/database/repositories';

jest.mock('@/database/client', () => ({ repos: {}, db: {} }));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), navigate: jest.fn(), back: jest.fn() } }));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const client = require('@/database/client') as { repos: Repositories };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const HomeScreen = require('@/app/(tabs)/index').default as () => React.JSX.Element;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { useAppStore } = require('@/stores/app') as typeof import('@/stores/app');

const DAY = '2026-11-24';

beforeAll(async () => {
  const { repos } = await createTestDatabase();
  Object.assign(client.repos, repos);
  repos.profile.ensureUser();
  repos.profile.updateSettings({ name: 'Luca', onboarded: true });
  repos.profile.setGoals({ calories: 2400, protein: 130, carbs: 270, fat: 80, fiber: 30, waterMl: 2000 });
  useAppStore.setState({ settings: repos.profile.getSettings(), selectedDate: DAY });
});

const renderHome = async () =>
  render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 412, height: 915 }, insets: { top: 24, left: 0, right: 0, bottom: 24 } }}>
      <ThemeProvider preference="dark">
        <HomeScreen />
      </ThemeProvider>
    </SafeAreaProvider>,
  );

describe('Home screen', () => {
  it('shows the empty day with the full goal remaining', async () => {
    await renderHome();
    expect(screen.getAllByText('2.400').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('kcal rimanenti')).toBeTruthy();
    expect(screen.getByText('Giornata ancora vuota')).toBeTruthy();
    expect(screen.getAllByText('Nessun alimento').length).toBeGreaterThan(0);
  });

  it('updates totals immediately when an entry is added', async () => {
    await renderHome();
    await act(async () => {
      client.repos.diary.addEntry({
        date: DAY,
        mealType: 'lunch',
        name: 'Pasta al pomodoro',
        amount: 150,
        unit: 'g',
        per100: { energyKcal: 250, protein: 20, carbs: 30, fat: 10 },
        basis: '100g',
        dataSource: 'label',
      });
      await Promise.resolve();
    });
    await waitFor(() => expect(screen.getByText('2.025')).toBeTruthy());
    expect(screen.getByText('Pasta al pomodoro')).toBeTruthy();
    expect(screen.getByText('1 voce registrata')).toBeTruthy();
  });
});
