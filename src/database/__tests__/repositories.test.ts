import { seedGenericFoods } from '../seed';
import { GENERIC_FOODS } from '../seed/generic-foods';
import { createTestDatabase } from './test-db';

type Ctx = Awaited<ReturnType<typeof createTestDatabase>>;

const DAY = '2026-11-24';
const YESTERDAY = '2026-11-23';

async function setup(): Promise<Ctx> {
  const ctx = await createTestDatabase();
  ctx.repos.profile.ensureUser();
  return ctx;
}

function addPasta(ctx: Ctx, date = DAY, amount = 150) {
  return ctx.repos.diary.addEntry({
    date,
    mealType: 'lunch',
    name: 'Pasta',
    amount,
    unit: 'g',
    per100: { energyKcal: 250, protein: 20, carbs: 30, fat: 10 },
    basis: '100g',
    dataSource: 'label',
  });
}

describe('diary repository', () => {
  it('logs an entry with consumed values computed centrally and updates the day summary', async () => {
    const ctx = await setup();
    const id = addPasta(ctx);
    const entry = ctx.repos.diary.getEntry(id)!;
    expect(entry.nutrients).toMatchObject({ energyKcal: 375, protein: 30, carbs: 45, fat: 15 });
    expect(entry.mealType).toBe('lunch');

    const summary = ctx.repos.summaries.range(DAY, DAY)[0];
    expect(summary).toMatchObject({ energyKcal: 375, protein: 30, entryCount: 1 });

    const day = ctx.repos.diary.getDay(DAY);
    expect(day.totals.energyKcal).toBe(375);
    expect(day.meals.find((m) => m.type === 'lunch')!.entries).toHaveLength(1);
    expect(day.meals).toHaveLength(7);
  });

  it('keeps the snapshot: editing the food later does not change the diary', async () => {
    const ctx = await setup();
    const foodId = ctx.repos.foods.create({
      name: 'Yogurt',
      basis: '100g',
      nutrients: { energyKcal: 60, protein: 4 },
      source: 'user',
      servingSize: 125,
    });
    const food = ctx.repos.foods.getById(foodId)!;
    const id = ctx.repos.diary.addEntry({
      date: DAY,
      mealType: 'breakfast',
      foodId,
      name: food.name,
      amount: 1,
      unit: 'serving',
      per100: food.nutrients,
      basis: food.basis,
      portionContext: { basis: '100g', servingAmount: 125 },
      dataSource: 'database',
    });
    ctx.repos.foods.update(foodId, { name: 'Yogurt', basis: '100g', nutrients: { energyKcal: 999, protein: 40 }, source: 'user' });
    expect(ctx.repos.diary.getEntry(id)!.nutrients.energyKcal).toBe(75);
    expect(ctx.repos.foods.usageOf(foodId)?.useCount).toBe(1);
  });

  it('edits quantity and values, recomputing totals', async () => {
    const ctx = await setup();
    const id = addPasta(ctx);
    ctx.repos.diary.updateEntry(id, { amount: 200 });
    expect(ctx.repos.diary.getEntry(id)!.nutrients.energyKcal).toBe(500);
    ctx.repos.diary.updateEntry(id, { per100: { energyKcal: 100, protein: 5, carbs: 10, fat: 2 } });
    const e = ctx.repos.diary.getEntry(id)!;
    expect(e.nutrients.energyKcal).toBe(200);
    expect(e.dataSource).toBe('manual');
    expect(ctx.repos.summaries.range(DAY, DAY)[0].energyKcal).toBe(200);
  });

  it('moves, duplicates and deletes entries', async () => {
    const ctx = await setup();
    const id = addPasta(ctx);
    ctx.repos.diary.moveEntry(id, YESTERDAY, 'dinner');
    expect(ctx.repos.diary.getEntry(id)!.date).toBe(YESTERDAY);
    expect(ctx.repos.summaries.range(DAY, DAY)).toHaveLength(0);
    expect(ctx.repos.summaries.range(YESTERDAY, YESTERDAY)[0].energyKcal).toBe(375);

    const copy = ctx.repos.diary.duplicateEntry(id);
    expect(copy).not.toBe(id);
    expect(ctx.repos.summaries.range(YESTERDAY, YESTERDAY)[0].energyKcal).toBe(750);

    const removed = ctx.repos.diary.getEntry(copy)!;
    ctx.repos.diary.deleteEntry(copy);
    expect(ctx.repos.diary.getEntry(copy)).toBeNull();
    expect(ctx.repos.summaries.range(YESTERDAY, YESTERDAY)[0].energyKcal).toBe(375);
    expect(ctx.repos.meta.deletionsSince(0).some((d) => d.recordId === copy)).toBe(true);

    ctx.repos.diary.restoreEntry(removed);
    expect(ctx.repos.summaries.range(YESTERDAY, YESTERDAY)[0].energyKcal).toBe(750);
  });

  it('copies a meal and a whole day', async () => {
    const ctx = await setup();
    addPasta(ctx, YESTERDAY);
    ctx.repos.diary.quickAdd({ date: YESTERDAY, mealType: 'breakfast', name: 'Colazione al bar', nutrients: { energyKcal: 320, protein: 8, carbs: 45, fat: 12 } });
    ctx.repos.diary.copyMeal({ date: YESTERDAY, type: 'lunch' }, { date: DAY, type: 'dinner' });
    expect(ctx.repos.diary.getDay(DAY).meals.find((m) => m.type === 'dinner')!.entries).toHaveLength(1);

    ctx.repos.diary.copyDay(YESTERDAY, DAY, ['breakfast']);
    const day = ctx.repos.diary.getDay(DAY);
    expect(day.totals.energyKcal).toBe(375 + 320);
    expect(day.meals.find((m) => m.type === 'breakfast')!.entries[0].dataSource).toBe('quick_add');
  });

  it('deletes a meal with its entries', async () => {
    const ctx = await setup();
    addPasta(ctx);
    const removed = ctx.repos.diary.deleteMeal(DAY, 'lunch');
    expect(removed).toHaveLength(1);
    expect(ctx.repos.diary.getDay(DAY).entryCount).toBe(0);
  });

  it('rejects units the food cannot resolve', async () => {
    const ctx = await setup();
    expect(() =>
      ctx.repos.diary.addEntry({
        date: DAY,
        mealType: 'lunch',
        name: 'X',
        amount: 1,
        unit: 'piece',
        per100: { energyKcal: 100 },
        basis: '100g',
        dataSource: 'manual',
      }),
    ).toThrow();
  });
});

describe('foods repository', () => {
  it('seeds the reference database idempotently', async () => {
    const ctx = await setup();
    seedGenericFoods(ctx.repos);
    seedGenericFoods(ctx.repos);
    expect(ctx.repos.foods.count()).toBe(GENERIC_FOODS.length);
  });

  it('searches partial names, accents and brands, ranking frequent foods first', async () => {
    const ctx = await setup();
    seedGenericFoods(ctx.repos);
    const results = ctx.repos.foods.search('parmig');
    expect(results[0].food.name).toBe('Parmigiano Reggiano');
    expect(ctx.repos.foods.search('caffe')[0].food.name).toBe('Caffè espresso');

    const brandId = ctx.repos.foods.create({ name: 'Frollini al cacao', brand: 'Forno Rossi', basis: '100g', nutrients: { energyKcal: 480 }, source: 'user', barcodes: ['8001234567890'] });
    expect(ctx.repos.foods.search('rossi')[0].food.id).toBe(brandId);
    expect(ctx.repos.foods.search('8001234567890')[0].food.id).toBe(brandId);
    expect(ctx.repos.foods.findByBarcode('8001234567890')?.id).toBe(brandId);

    const latte = ctx.repos.foods.search('latte');
    const semi = latte.find((r) => r.food.name === 'Latte parzialmente scremato')!.food;
    for (let i = 0; i < 3; i++) ctx.repos.foods.recordUsage(semi.id, 250, 'ml', 'breakfast');
    expect(ctx.repos.foods.search('latte')[0].food.id).toBe(semi.id);
    expect(ctx.repos.foods.recent(5)[0].food.id).toBe(semi.id);
  });

  it('marks favourites and deletes foods without breaking diary entries', async () => {
    const ctx = await setup();
    const id = ctx.repos.foods.create({ name: 'Torta', basis: '100g', nutrients: { energyKcal: 350 }, source: 'user' });
    ctx.repos.foods.setFavorite(id, true);
    expect(ctx.repos.foods.favorites()[0].food.id).toBe(id);
    const entry = ctx.repos.diary.addEntry({ date: DAY, mealType: 'afternoon_snack', foodId: id, name: 'Torta', amount: 80, unit: 'g', per100: { energyKcal: 350 }, basis: '100g', dataSource: 'manual' });
    ctx.repos.foods.delete(id);
    const e = ctx.repos.diary.getEntry(entry)!;
    expect(e.foodId).toBeNull();
    expect(e.nutrients.energyKcal).toBe(280);
  });
});

describe('goals, water, weight', () => {
  it('keeps goal history so past days compare with the goals of that time', async () => {
    const ctx = await setup();
    expect(ctx.repos.profile.goalsFor(DAY).calories).toBe(2000);
    ctx.repos.profile.setGoals({ calories: 2400, protein: 130, carbs: 270, fat: 80, fiber: 30, waterMl: 2000 }, '2026-11-01');
    ctx.repos.profile.setGoals({ calories: 2200, protein: 130, carbs: 240, fat: 75, fiber: 30, waterMl: 2000 }, DAY);
    expect(ctx.repos.profile.goalsFor('2026-10-10').calories).toBe(2400);
    expect(ctx.repos.profile.goalsFor(DAY).calories).toBe(2200);
  });

  it('records whether each calorie goal came from the app estimate or was typed', async () => {
    const ctx = await setup();
    const g = { calories: 2210, protein: 130, carbs: 240, fat: 75, fiber: 30, waterMl: 2000 };
    ctx.repos.profile.setGoals(g, '2026-11-01', { source: 'suggested', maintenanceKcal: 2455.6 });
    ctx.repos.profile.setGoals({ ...g, calories: 2000 }, DAY);
    expect(ctx.repos.profile.maintenanceHistory()).toEqual([
      { effectiveFrom: '1970-01-01', calories: 2210, calorieSource: 'suggested', maintenanceKcal: 2456 },
      { effectiveFrom: DAY, calories: 2000, calorieSource: 'manual', maintenanceKcal: null },
    ]);
    // Saving again on the same day replaces the origin too.
    ctx.repos.profile.setGoals(g, DAY, { source: 'suggested', maintenanceKcal: 2456 });
    expect(ctx.repos.profile.maintenanceHistory()[1]).toMatchObject({ calorieSource: 'suggested', maintenanceKcal: 2456 });
    expect(ctx.repos.profile.goalHistory()[1]).not.toHaveProperty('calorieSource');
  });

  it('tracks water with undo and feeds the daily summary', async () => {
    const ctx = await setup();
    const a = ctx.repos.water.add(DAY, 250);
    ctx.repos.water.add(DAY, 500);
    expect(ctx.repos.water.totalFor(DAY)).toBe(750);
    expect(ctx.repos.summaries.range(DAY, DAY)[0].waterMl).toBe(750);
    ctx.repos.water.delete(a);
    expect(ctx.repos.summaries.range(DAY, DAY)[0].waterMl).toBe(500);
    expect(() => ctx.repos.water.add(DAY, 0)).toThrow();
  });

  it('stores weight in kg and validates the range', async () => {
    const ctx = await setup();
    ctx.repos.weight.add({ date: '2026-11-01', weightKg: 80.4 });
    ctx.repos.weight.add({ date: DAY, weightKg: 79.1, notes: ' dopo la corsa ' });
    expect(ctx.repos.weight.first()?.weightKg).toBe(80.4);
    expect(ctx.repos.weight.latest()?.notes).toBe('dopo la corsa');
    expect(() => ctx.repos.weight.add({ date: DAY, weightKg: 5 })).toThrow();
  });
});

describe('recipes and templates', () => {
  it('saves a recipe, exposes it as a loggable food and logs a serving', async () => {
    const ctx = await setup();
    const recipeId = ctx.repos.recipes.save({
      name: 'Pasta al pomodoro',
      servings: 4,
      finalWeightG: 1100,
      ingredients: [
        { foodId: null, name: 'Pasta', amount: 320, unit: 'g', per100: { energyKcal: 359, protein: 12.5, carbs: 71.2, fat: 2 }, basis: '100g', portionContext: { basis: '100g' } },
        { foodId: null, name: 'Passata', amount: 400, unit: 'g', per100: { energyKcal: 33, protein: 1.4, carbs: 5, fat: 0.2 }, basis: '100g', portionContext: { basis: '100g' } },
        { foodId: null, name: 'Olio EVO', amount: 2, unit: 'tbsp', per100: { energyKcal: 899, fat: 99.9 }, basis: '100g', portionContext: { basis: '100g', density: 0.916 } },
      ],
    });
    const recipe = ctx.repos.recipes.get(recipeId)!;
    expect(recipe.nutrition.total.energyKcal).toBeCloseTo(1148.8 + 132 + 247.0, 0);
    expect(recipe.nutrition.perServing.energyKcal).toBeCloseTo(recipe.nutrition.total.energyKcal! / 4, 2);

    const food = ctx.repos.foods.getById(recipe.foodId!)!;
    expect(food.source).toBe('recipe');
    expect(food.servingSize).toBeCloseTo(275, 5);
    expect(food.nutrients.energyKcal).toBeCloseTo(recipe.nutrition.per100g.energyKcal!, 3);

    const entryId = ctx.repos.diary.addEntry({
      date: DAY,
      mealType: 'dinner',
      foodId: food.id,
      recipeId,
      name: food.name,
      amount: 1,
      unit: 'serving',
      per100: food.nutrients,
      basis: '100g',
      portionContext: { basis: '100g', servingAmount: food.servingSize },
      dataSource: 'calculated',
    });
    expect(ctx.repos.diary.getEntry(entryId)!.nutrients.energyKcal).toBeCloseTo(recipe.nutrition.perServing.energyKcal!, 1);
  });

  it('creates a habitual meal from a logged meal and applies it with one call', async () => {
    const ctx = await setup();
    addPasta(ctx, YESTERDAY);
    const templateId = ctx.repos.templates.createFromMeal('Pranzo abituale', YESTERDAY, 'lunch');
    expect(ctx.repos.templates.list()[0]).toMatchObject({ name: 'Pranzo abituale', itemCount: 1, energyKcal: 375 });
    ctx.repos.templates.apply(templateId, DAY, 'lunch');
    expect(ctx.repos.diary.getDay(DAY).totals.energyKcal).toBe(375);
    expect(ctx.repos.templates.list()[0].useCount).toBe(1);
  });
});

describe('external cache', () => {
  it('expires entries but keeps stale copies for offline use', async () => {
    const ctx = await setup();
    ctx.repos.cache.set('off:123', 'openfoodfacts', { name: 'x' }, -1);
    expect(ctx.repos.cache.get('off:123')).toBeNull();
    expect(ctx.repos.cache.getStale<{ name: string }>('off:123')?.value.name).toBe('x');
  });
});
