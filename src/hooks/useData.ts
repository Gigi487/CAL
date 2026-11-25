import { repos } from '@/database/client';
import { useDbQuery } from './useDbQuery';

export const useDay = (date: string) =>
  useDbQuery(() => repos.diary.getDay(date), [date], ['entries', 'meals']);

export const useGoals = (date: string) => useDbQuery(() => repos.profile.goalsFor(date), [date], ['goals']);

export const useWaterTotal = (date: string) => useDbQuery(() => repos.water.totalFor(date), [date], ['water']);

export const useWaterEntries = (date: string) => useDbQuery(() => repos.water.listForDate(date), [date], ['water']);

export const useSummaries = (start: string, end: string) =>
  useDbQuery(() => repos.summaries.range(start, end), [start, end], ['summaries', 'water', 'entries']);

export const useWeights = () => useDbQuery(() => repos.weight.list(), [], ['weight']);

export const useEntry = (id: string) => useDbQuery(() => repos.diary.getEntry(id), [id], ['entries']);

export const useFood = (id: string) => useDbQuery(() => repos.foods.getById(id), [id], ['foods', 'favorites']);

export const useRecipes = () => useDbQuery(() => repos.recipes.list(), [], ['recipes']);

export const useTemplates = () => useDbQuery(() => repos.templates.list(), [], ['templates']);
