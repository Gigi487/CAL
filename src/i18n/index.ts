import { getLocales } from 'expo-localization';
import { useCallback } from 'react';
import { create } from 'zustand';
import type { LanguagePreference } from '@/types/domain';
import { en } from './en';
import { it, type Dictionary } from './it';

/**
 * Tiny typed i18n. Add a language by creating a dictionary with the same shape and
 * registering it in DICTIONARIES (and in LANGUAGES for the picker).
 */
export const DICTIONARIES = { it, en } as const;
export type Lang = keyof typeof DICTIONARIES;
export const LANGUAGES: Lang[] = ['it', 'en'];

type Leaves<T, P extends string = ''> = {
  [K in keyof T & string]: T[K] extends string ? `${P}${K}` : T[K] extends readonly unknown[] ? never : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];
export type TKey = Leaves<Dictionary>;

export function resolveLanguage(pref: LanguagePreference): Lang {
  if (pref === 'it' || pref === 'en') return pref;
  const code = getLocales()[0]?.languageCode ?? 'it';
  return (LANGUAGES as string[]).includes(code) ? (code as Lang) : 'en';
}

interface I18nState {
  lang: Lang;
  setLang: (lang: Lang) => void;
}

export const useI18nStore = create<I18nState>((set) => ({
  lang: resolveLanguage('system'),
  setLang: (lang) => set({ lang }),
}));

function lookup(dict: unknown, key: string): unknown {
  return key.split('.').reduce<unknown>((node, part) => (node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined), dict);
}

export function translate(lang: Lang, key: TKey | string, params?: Record<string, string | number>): string {
  const raw = lookup(DICTIONARIES[lang], key) ?? lookup(DICTIONARIES.it, key);
  if (typeof raw !== 'string') return key;
  if (!params) return raw;
  return raw.replace(/\{\{(\w+)\}\}/g, (_, name: string) => (params[name] != null ? String(params[name]) : ''));
}

/** Non-hook access (services, notifications). */
export const t = (key: TKey | string, params?: Record<string, string | number>) => translate(useI18nStore.getState().lang, key, params);

export function useT() {
  const lang = useI18nStore((s) => s.lang);
  const tr = useCallback((key: TKey | string, params?: Record<string, string | number>) => translate(lang, key, params), [lang]);
  return { t: tr, lang, dict: DICTIONARIES[lang] as Dictionary };
}

export const localeOf = (lang: Lang) => (lang === 'it' ? 'it-IT' : 'en-GB');
