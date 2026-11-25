import type { NutrientValues, ValueSources } from '@/types/domain';
import { completeNutrients, roundTo } from '@/services/nutrition/calc';
import { fetchWithTimeout, RateLimiter } from '@/services/network';
import { getUsdaKey } from '@/services/secrets';
import { AppError } from '@/utils/errors';
import type { ExternalFoodCandidate } from './types';

/**
 * USDA FoodData Central search (https://fdc.nal.usda.gov/api-guide). Needs a free key.
 * USDA carbohydrates are "by difference" and include fibre; they are converted to
 * available carbohydrates (EU convention) and marked as calculated.
 */
const limiter = new RateLimiter(10, 30);

interface FdcNutrient {
  nutrientNumber?: string;
  nutrientName?: string;
  unitName?: string;
  value?: number;
}
interface FdcFood {
  fdcId: number;
  description: string;
  brandOwner?: string;
  brandName?: string;
  dataType?: string;
  servingSize?: number;
  servingSizeUnit?: string;
  householdServingFullText?: string;
  ingredients?: string;
  foodNutrients?: FdcNutrient[];
}

const byNumber = (list: FdcNutrient[], num: string): number | null => {
  const f = list.find((x) => x.nutrientNumber === num);
  return f?.value != null && Number.isFinite(f.value) ? f.value : null;
};

export function mapFdcFood(f: FdcFood): ExternalFoodCandidate | null {
  const list = f.foodNutrients ?? [];
  const carbsTotal = byNumber(list, '205');
  const fiber = byNumber(list, '291');
  const declared: NutrientValues = {
    energyKcal: byNumber(list, '208'),
    energyKj: byNumber(list, '268'),
    protein: byNumber(list, '203'),
    carbs: carbsTotal != null ? roundTo(Math.max(0, carbsTotal - (fiber ?? 0)), 2) : null,
    sugars: byNumber(list, '269'),
    fat: byNumber(list, '204'),
    saturatedFat: byNumber(list, '606'),
    fiber,
    sodium: byNumber(list, '307'),
    cholesterol: byNumber(list, '601'),
  };
  const sources: ValueSources = {};
  for (const [k, v] of Object.entries(declared)) if (v != null) sources[k as keyof NutrientValues] = 'database';
  if (declared.carbs != null && fiber != null) sources.carbs = 'calculated';
  const { values, sources: done } = completeNutrients(declared, sources);
  if (values.energyKcal == null) return null;
  const brand = f.brandName || f.brandOwner || null;
  const name = f.description.charAt(0) + f.description.slice(1).toLowerCase();
  const servingG = f.servingSize && /^g/i.test(f.servingSizeUnit ?? '') ? f.servingSize : null;
  const ref = String(f.fdcId);
  return {
    key: `usda:${ref}`,
    source: 'usda',
    sourceRef: ref,
    name,
    brand,
    imageUrl: null,
    energyKcal: values.energyKcal ?? null,
    protein: values.protein ?? null,
    carbs: values.carbs ?? null,
    fat: values.fat ?? null,
    basis: '100g',
    input: {
      name,
      brand,
      basis: '100g',
      nutrients: values,
      valueSources: done,
      servingSize: servingG,
      servingUnit: servingG ? 'g' : null,
      servingLabel: f.householdServingFullText ?? null,
      ingredientsText: f.ingredients ?? null,
      source: 'usda',
      sourceRef: ref,
      isVerified: f.dataType === 'Foundation' || f.dataType === 'SR Legacy',
    },
  };
}

export async function searchUsda(query: string, signal?: AbortSignal): Promise<ExternalFoodCandidate[]> {
  const key = await getUsdaKey();
  if (!key) return [];
  await limiter.take();
  const url =
    `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(key)}` +
    `&query=${encodeURIComponent(query)}&pageSize=15&dataType=${encodeURIComponent('Foundation,SR Legacy,Branded')}`;
  const res = await fetchWithTimeout(url, { timeoutMs: 15000, signal });
  if (!res.ok) throw new AppError('provider_unavailable', `USDA HTTP ${res.status}`);
  const json = (await res.json()) as { foods?: FdcFood[] };
  return (json.foods ?? []).map(mapFdcFood).filter((c): c is ExternalFoodCandidate => c != null);
}
