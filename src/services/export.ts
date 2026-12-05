import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { Repositories } from '@/database/repositories';
import { NUTRIENT_KEYS, type NutrientKey } from '@/types/domain';
import { roundTo } from '@/services/nutrition/calc';
import { AppError } from '@/utils/errors';

/**
 * Export of the user's data as CSV (one file per dataset, bundled as a single
 * semicolon-separated text with sections) or as a single JSON document.
 */

export type ExportFormat = 'csv' | 'json';
export interface ExportOptions {
  format: ExportFormat;
  start: string;
  end: string;
}

const csvCell = (v: unknown): string => {
  if (v == null) return '';
  const s = typeof v === 'number' ? String(roundTo(v, 3)).replace('.', ',') : String(v);
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csvRow = (cells: unknown[]) => cells.map(csvCell).join(';');

const NUTRIENT_HEADERS: Record<NutrientKey, string> = {
  energyKcal: 'kcal',
  energyKj: 'kJ',
  protein: 'proteine_g',
  carbs: 'carboidrati_g',
  sugars: 'zuccheri_g',
  fat: 'grassi_g',
  saturatedFat: 'grassi_saturi_g',
  fiber: 'fibre_g',
  salt: 'sale_g',
  sodium: 'sodio_mg',
  cholesterol: 'colesterolo_mg',
};

export function buildExport(repos: Repositories, opts: ExportOptions): { content: string; fileName: string; mimeType: string } {
  const entries = repos.diary.entriesInRange(opts.start, opts.end);
  const meals = repos.diary.mealsInRange(opts.start, opts.end);
  const water = repos.water.inRange(opts.start, opts.end);
  const weight = repos.weight.list({ start: opts.start, end: opts.end });
  const summaries = repos.summaries.range(opts.start, opts.end);
  const personalFoods = repos.foods.personal();
  const recipes = repos.recipes.list().map((r) => repos.recipes.get(r.id)).filter(Boolean);
  const goals = repos.profile.goalHistory();
  // Learned rules are not dated: they are exported whole, whatever the range.
  const rules = repos.rules.listByFood();
  const stamp = `${opts.start}_${opts.end}`;

  if (opts.format === 'json') {
    const doc = {
      app: 'Cal',
      exportedAt: new Date().toISOString(),
      range: { start: opts.start, end: opts.end },
      units: { energy: 'kcal', mass: 'g', sodium: 'mg', cholesterol: 'mg', water: 'ml', weight: 'kg' },
      goals,
      dailySummaries: summaries,
      diary: entries.map((e) => ({
        date: e.date,
        meal: e.mealType,
        time: e.time,
        name: e.name,
        brand: e.brand,
        amount: e.amount,
        unit: e.unit,
        baseQuantity: e.baseQuantity,
        basis: e.basis,
        nutrients: e.nutrients,
        per100: e.per100,
        source: e.dataSource,
        valueSources: e.valueSources,
        estimated: e.isEstimated,
        notes: e.notes,
      })),
      meals: meals.map((m) => ({ date: m.date, meal: m.type, time: m.time, notes: m.notes, rating: m.rating, hungerBefore: m.hungerBefore, fullnessAfter: m.fullnessAfter })),
      water,
      weight,
      personalFoods: personalFoods.map((f) => ({ name: f.name, brand: f.brand, basis: f.basis, nutrients: f.nutrients, barcodes: f.barcodes, source: f.source, ingredients: f.ingredientsText })),
      recipes,
      learnedRules: rules.flatMap((g) =>
        g.rules.map((r) => ({ food: g.name, brand: g.brand, kind: r.kind, word: r.word, written: r.written, quantity: r.quantity, unit: r.quantity == null ? null : g.basis === '100ml' ? 'ml' : 'g', updatedAt: new Date(r.updatedAt).toISOString() })),
      ),
    };
    return { content: JSON.stringify(doc, null, 2), fileName: `cal-export-${stamp}.json`, mimeType: 'application/json' };
  }

  const lines: string[] = [];
  const section = (title: string) => {
    if (lines.length) lines.push('');
    lines.push(`# ${title}`);
  };
  section('diario');
  lines.push(csvRow(['data', 'pasto', 'ora', 'alimento', 'marca', 'quantita', 'unita', ...NUTRIENT_KEYS.map((k) => NUTRIENT_HEADERS[k]), 'fonte', 'stimato', 'note']));
  for (const e of entries) {
    lines.push(csvRow([e.date, e.mealType, e.time, e.name, e.brand, e.amount, e.unit, ...NUTRIENT_KEYS.map((k) => e.nutrients[k]), e.dataSource, e.isEstimated ? 'si' : 'no', e.notes]));
  }
  section('totali_giornalieri');
  lines.push(csvRow(['data', 'kcal', 'proteine_g', 'carboidrati_g', 'grassi_g', 'fibre_g', 'zuccheri_g', 'grassi_saturi_g', 'sale_g', 'acqua_ml', 'voci']));
  for (const s of summaries) lines.push(csvRow([s.date, s.energyKcal, s.protein, s.carbs, s.fat, s.fiber, s.sugars, s.saturatedFat, s.salt, s.waterMl, s.entryCount]));
  section('acqua');
  lines.push(csvRow(['data', 'ora', 'ml']));
  for (const w of water) lines.push(csvRow([w.date, w.time, w.amountMl]));
  section('peso');
  lines.push(csvRow(['data', 'ora', 'kg', 'note']));
  for (const w of weight) lines.push(csvRow([w.date, w.time, w.weightKg, w.notes]));
  section('obiettivi');
  lines.push(csvRow(['dal', 'kcal', 'proteine_g', 'carboidrati_g', 'grassi_g', 'fibre_g', 'acqua_ml']));
  for (const g of goals) lines.push(csvRow([g.effectiveFrom, g.calories, g.protein, g.carbs, g.fat, g.fiber, g.waterMl]));
  section('alimenti_personali');
  lines.push(csvRow(['nome', 'marca', 'base', ...NUTRIENT_KEYS.map((k) => NUTRIENT_HEADERS[k]), 'barcode', 'fonte']));
  for (const f of personalFoods) lines.push(csvRow([f.name, f.brand, f.basis, ...NUTRIENT_KEYS.map((k) => f.nutrients[k]), f.barcodes.join(' '), f.source]));
  section('ricette');
  lines.push(csvRow(['ricetta', 'porzioni', 'peso_finale_g', 'ingrediente', 'quantita', 'unita', 'kcal_totali_ricetta']));
  for (const r of recipes) {
    if (!r) continue;
    for (const i of r.ingredients) lines.push(csvRow([r.name, r.servings, r.finalWeightG, i.name, i.amount, i.unit, r.nutrition.total.energyKcal]));
  }
  section('regole_imparate');
  lines.push(csvRow(['alimento', 'marca', 'tipo', 'parola', 'scritto', 'quantita', 'unita', 'aggiornata']));
  for (const g of rules) {
    for (const r of g.rules) {
      lines.push(csvRow([g.name, g.brand, r.kind, r.word, r.written, r.quantity, r.quantity == null ? null : g.basis === '100ml' ? 'ml' : 'g', new Date(r.updatedAt).toISOString()]));
    }
  }
  // BOM so spreadsheet apps detect UTF-8 (accents in food names).
  return { content: `﻿${lines.join('\r\n')}`, fileName: `cal-export-${stamp}.csv`, mimeType: 'text/csv' };
}

export async function shareExport(repos: Repositories, opts: ExportOptions): Promise<void> {
  const { content, fileName, mimeType } = buildExport(repos, opts);
  const file = new File(Paths.cache, fileName);
  if (file.exists) file.delete();
  file.create();
  await file.write(content);
  if (!(await Sharing.isAvailableAsync())) throw new AppError('unknown', 'Sharing not available');
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: fileName, UTI: mimeType === 'text/csv' ? 'public.comma-separated-values-text' : 'public.json' });
}
