import { create } from 'zustand';
import { repos } from '@/database/client';
import { resolveLanguage, useI18nStore } from '@/i18n';
import type { UserSettings } from '@/types/domain';
import { todayKey } from '@/utils/date';

interface AppState {
  /** Day shown by Home and Diary (they stay in sync). */
  selectedDate: string;
  settings: UserSettings | null;
  setDate: (date: string) => void;
  loadSettings: () => UserSettings;
  updateSettings: (patch: Partial<UserSettings>) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  selectedDate: todayKey(),
  settings: null,
  setDate: (date) => set({ selectedDate: date }),
  loadSettings: () => {
    const settings = repos.profile.getSettings();
    useI18nStore.getState().setLang(resolveLanguage(settings.language));
    set({ settings });
    return settings;
  },
  updateSettings: (patch) => {
    repos.profile.updateSettings(patch);
    const next = { ...(get().settings ?? repos.profile.getSettings()), ...patch };
    if (patch.language) useI18nStore.getState().setLang(resolveLanguage(patch.language));
    set({ settings: next });
  },
}));

export const useSettings = (): UserSettings => {
  const s = useAppStore((st) => st.settings);
  if (!s) throw new Error('Settings not loaded');
  return s;
};
