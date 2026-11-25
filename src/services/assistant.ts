import type { Repositories } from '@/database/repositories';
import type { MealType } from '@/types/domain';
import { roundTo } from '@/services/nutrition/calc';
import { addDays, todayKey } from '@/utils/date';
import { runChat } from '@/services/ai/client';
import type { AIMessage } from '@/services/ai/types';
import { GENERIC_FOODS } from '@/database/seed/generic-foods';

/**
 * Nutrition assistant. The model only sees a snapshot of what the user actually
 * logged (built here from the local database) and is told to answer from it, so it
 * cannot invent intake data. General food knowledge questions ("foods rich in
 * protein") are answered from the local reference database values included below.
 */

const r1 = (v: number | null | undefined) => (v == null ? null : roundTo(v, 1));

export function buildAssistantContext(repos: Repositories, lang: 'it' | 'en'): string {
  const today = todayKey();
  const yesterday = addDays(today, -1);
  const weekStart = addDays(today, -6);

  const day = (date: string) => {
    const d = repos.diary.getDay(date);
    const goals = repos.profile.goalsFor(date);
    return {
      date,
      totals: {
        kcal: r1(d.totals.energyKcal),
        protein_g: r1(d.totals.protein),
        carbs_g: r1(d.totals.carbs),
        fat_g: r1(d.totals.fat),
        fiber_g: r1(d.totals.fiber),
        sugars_g: r1(d.totals.sugars),
        salt_g: r1(d.totals.salt),
      },
      water_ml: repos.water.totalFor(date),
      goals: { kcal: goals.calories, protein_g: goals.protein, carbs_g: goals.carbs, fat_g: goals.fat, fiber_g: goals.fiber, water_ml: goals.waterMl },
      meals: d.meals
        .filter((m) => m.entries.length > 0)
        .map((m) => ({
          meal: m.type as MealType,
          kcal: r1(m.totals.energyKcal),
          protein_g: r1(m.totals.protein),
          carbs_g: r1(m.totals.carbs),
          fat_g: r1(m.totals.fat),
          items: m.entries.map((e) => ({
            name: e.name,
            quantity: `${roundTo(e.amount, 1)} ${e.unit}`,
            kcal: r1(e.nutrients.energyKcal),
            protein_g: r1(e.nutrients.protein),
            estimated: e.isEstimated,
          })),
        })),
    };
  };

  const week = repos.summaries.range(weekStart, today);
  const counts = new Map<string, number>();
  for (const e of repos.diary.entriesInRange(weekStart, today)) counts.set(e.name, (counts.get(e.name) ?? 0) + 1);
  const topFoods = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name, times]) => ({ name, times }));

  const proteinRich = GENERIC_FOODS.filter((f) => f[4] >= 15)
    .sort((a, b) => b[4] - a[4])
    .slice(0, 25)
    .map((f) => ({ name: lang === 'it' ? f[0] : f[1], protein_per_100g: f[4], kcal_per_100g: f[3] }));

  const snapshot = {
    now: new Date().toISOString(),
    today: day(today),
    yesterday: day(yesterday),
    last_7_days: week.map((s) => ({ date: s.date, kcal: r1(s.energyKcal), protein_g: r1(s.protein), carbs_g: r1(s.carbs), fat_g: r1(s.fat), fiber_g: r1(s.fiber), water_ml: s.waterMl, entries: s.entryCount })),
    days_logged_last_7: week.filter((s) => s.entryCount > 0).length,
    most_frequent_foods_last_7_days: topFoods,
    reference_protein_rich_foods: proteinRich,
  };
  return JSON.stringify(snapshot);
}

export function assistantSystemPrompt(context: string, lang: 'it' | 'en'): string {
  const language = lang === 'it' ? 'Italian' : 'English';
  return `You are the nutrition assistant inside "Cal", a personal food diary. Answer in ${language}, briefly (max ~120 words unless asked for detail), in plain sentences or short lists.

DATA (JSON snapshot of what the user logged; the only source of truth about their intake):
${context}

Rules:
- Use only the numbers in DATA for anything about the user's intake, goals, weight or water. If something is not in DATA, say it is not recorded. Never invent foods, quantities or values.
- Values marked "estimated" come from photo estimates: mention it when relevant.
- For general food knowledge use the reference foods in DATA first; otherwise give typical values and say they are typical averages.
- Tone: neutral, kind, non-judgemental, never obsessive. Never say "you failed", "too much", "you must compensate", never suggest skipping meals, fasting or extreme restriction. Overshooting a goal is just information.
- No medical diagnoses or treatment advice; for health conditions suggest asking a professional.
- Suggestions to complete a meal: concrete foods and portions, framed as options.`;
}

export async function askAssistant(
  repos: Repositories,
  history: { role: 'user' | 'assistant'; content: string }[],
  question: string,
  lang: 'it' | 'en',
  signal?: AbortSignal,
): Promise<string> {
  const system = assistantSystemPrompt(buildAssistantContext(repos, lang), lang);
  const messages: AIMessage[] = [
    ...history.slice(-10).map((m) => ({ role: m.role, parts: [{ type: 'text' as const, text: m.content }] })),
    { role: 'user', parts: [{ type: 'text', text: question }] },
  ];
  const res = await runChat(system, messages, signal);
  return res.text;
}
