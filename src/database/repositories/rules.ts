import { and, asc, eq, inArray, ne } from 'drizzle-orm';
import type { NutritionBasis } from '@/types/domain';
import { emptyRules, type TextRules, type UnitKey, type VagueKey } from '@/services/meal-text/types';
import { newId } from '@/utils/id';
import { emitChange } from '../events';
import * as s from '../schema';
import type { AppDatabase } from '../types';
import { tombstone } from './shared';

/**
 * What Cal learns from the corrections in "Scrivi cosa hai mangiato" (MIGLIORAMENTI.txt,
 * step 7). Every rule belongs to one food, so "un po'" of olive oil never changes
 * "un po'" of potatoes. The latest correction replaces the previous value.
 */
export type RuleKind = 'alias' | 'portion' | 'vague' | 'unit';

export interface FoodRule {
  id: string;
  kind: RuleKind;
  foodId: string;
  /** alias: normalised words; vague: canonical vague word; unit: canonical unit; portion: ''. */
  word: string;
  /** The words as the user last wrote them ("un po'", "bustine"). */
  written: string | null;
  /** Quantity in the food's base unit (g or ml); null for aliases. */
  quantity: number | null;
  updatedAt: number;
}

export interface FoodRuleGroup {
  foodId: string;
  name: string;
  brand: string | null;
  basis: NutritionBasis;
  rules: FoodRule[];
}

const KIND_ORDER: Record<RuleKind, number> = { alias: 0, portion: 1, vague: 2, unit: 3 };

const mapRule = (r: typeof s.foodRules.$inferSelect): FoodRule => ({
  id: r.id,
  kind: r.kind as RuleKind,
  foodId: r.foodId,
  word: r.word,
  written: r.written,
  quantity: r.quantity,
  updatedAt: r.updatedAt,
});

type Tx = Parameters<Parameters<AppDatabase['transaction']>[0]>[0] | AppDatabase;

export function createRulesRepository(db: AppDatabase) {
  /** Insert or replace the rule (kind, word, food): the newest correction wins. */
  const upsert = (kind: RuleKind, foodId: string, word: string, written: string | null, quantity: number | null, tx: Tx = db) => {
    const ts = Date.now();
    tx.insert(s.foodRules)
      .values({ id: newId(), kind, foodId, word, written, quantity, createdAt: ts, updatedAt: ts })
      .onConflictDoUpdate({ target: [s.foodRules.kind, s.foodRules.word, s.foodRules.foodId], set: { written, quantity, updatedAt: ts } })
      .run();
  };

  const validQuantity = (q: number) => Number.isFinite(q) && q > 0 && q < 100_000;

  return {
    /** All rules, in the shape the sentence reader uses. */
    load(): TextRules {
      const rules = emptyRules();
      for (const r of db.select().from(s.foodRules).all()) {
        if (r.kind === 'alias') rules.alias.set(r.word, r.foodId);
        else if (r.quantity == null || !validQuantity(r.quantity)) continue;
        else if (r.kind === 'portion') rules.portion.set(r.foodId, r.quantity);
        else if (r.kind === 'vague') rules.vague.set(`${r.word}|${r.foodId}`, r.quantity);
        else if (r.kind === 'unit') rules.unit.set(`${r.word}|${r.foodId}`, r.quantity);
      }
      return rules;
    },

    /**
     * "cornetto" → Cornetto alla crema. One food per written key: pointing the same
     * words to another food replaces the old pairing.
     */
    setAlias(key: string, written: string, foodId: string): void {
      const word = key.trim();
      if (!word) return;
      db.transaction((tx) => {
        const old = tx
          .select({ id: s.foodRules.id })
          .from(s.foodRules)
          .where(and(eq(s.foodRules.kind, 'alias'), eq(s.foodRules.word, word), ne(s.foodRules.foodId, foodId)))
          .all();
        if (old.length) {
          tx.delete(s.foodRules).where(inArray(s.foodRules.id, old.map((o) => o.id))).run();
          for (const o of old) tombstone(tx, 'food_rules', o.id);
        }
        upsert('alias', foodId, word, written.trim() || null, null, tx);
      });
      emitChange(['rules']);
    },

    /** Pasta → 90 g: the quantity used when the sentence says none. */
    setPortion(foodId: string, quantity: number): void {
      if (!validQuantity(quantity)) return;
      upsert('portion', foodId, '', null, quantity);
      emitChange(['rules']);
    },

    /** "un po'" + Olio extravergine → 8 g. */
    setVague(vague: VagueKey, written: string, foodId: string, quantity: number): void {
      if (!validQuantity(quantity)) return;
      upsert('vague', foodId, vague, written.trim() || null, quantity);
      emitChange(['rules']);
    },

    /** "bustina" + Zucchero → 4 g for one unit. */
    setUnit(unit: UnitKey, written: string, foodId: string, quantity: number): void {
      if (!validQuantity(quantity)) return;
      upsert('unit', foodId, unit, written.trim() || null, quantity);
      emitChange(['rules']);
    },

    /** Grouped by food for Profilo › Cosa ha imparato Cal; foods in name order. */
    listByFood(): FoodRuleGroup[] {
      const rows = db
        .select({ rule: s.foodRules, name: s.foods.name, brand: s.foods.brand, basis: s.foodNutrition.basis })
        .from(s.foodRules)
        .innerJoin(s.foods, eq(s.foods.id, s.foodRules.foodId))
        .leftJoin(s.foodNutrition, eq(s.foodNutrition.foodId, s.foods.id))
        .orderBy(asc(s.foods.name))
        .all();
      const groups = new Map<string, FoodRuleGroup>();
      for (const r of rows) {
        let g = groups.get(r.rule.foodId);
        if (!g) {
          g = { foodId: r.rule.foodId, name: r.name, brand: r.brand, basis: (r.basis as NutritionBasis | null) ?? '100g', rules: [] };
          groups.set(r.rule.foodId, g);
        }
        g.rules.push(mapRule(r.rule));
      }
      for (const g of groups.values()) g.rules.sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.word.localeCompare(b.word));
      return [...groups.values()];
    },

    /** Puts back a rule just deleted (the Annulla of a toast), with its original date. */
    restore(rule: FoodRule): void {
      db.insert(s.foodRules)
        .values({ id: rule.id, kind: rule.kind, foodId: rule.foodId, word: rule.word, written: rule.written, quantity: rule.quantity, createdAt: rule.updatedAt, updatedAt: rule.updatedAt })
        .onConflictDoNothing()
        .run();
      emitChange(['rules']);
    },

    count(): number {
      return db.select({ id: s.foodRules.id }).from(s.foodRules).all().length;
    },

    delete(id: string): void {
      db.transaction((tx) => {
        tx.delete(s.foodRules).where(eq(s.foodRules.id, id)).run();
        tombstone(tx, 'food_rules', id);
      });
      emitChange(['rules']);
    },

    deleteForFood(foodId: string): void {
      db.transaction((tx) => {
        const ids = tx.select({ id: s.foodRules.id }).from(s.foodRules).where(eq(s.foodRules.foodId, foodId)).all();
        tx.delete(s.foodRules).where(eq(s.foodRules.foodId, foodId)).run();
        for (const r of ids) tombstone(tx, 'food_rules', r.id);
      });
      emitChange(['rules']);
    },

    deleteAll(): void {
      db.transaction((tx) => {
        const ids = tx.select({ id: s.foodRules.id }).from(s.foodRules).all();
        tx.delete(s.foodRules).run();
        for (const r of ids) tombstone(tx, 'food_rules', r.id);
      });
      emitChange(['rules']);
    },
  };
}

export type RulesRepository = ReturnType<typeof createRulesRepository>;
