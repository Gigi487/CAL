import { DEFAULTS, SOFT_STEMS, WATER_PHRASES, type DefaultRule } from './lexicon';
import { contentStems, editDistance, fold, isNumericToken, nameParts, phraseKey, skeleton, stem } from './normalize';
import type { MatchVia, TextFood, TextRules, TextTemplate, UnitKey } from './types';

/**
 * Step 3: matches the words of one food to a food Cal knows. Order (spec): learned
 * aliases, then personal foods, recipes and pasti abituali, then scanned products, then
 * the local database. Never invents a food: when nothing covers every word, no match.
 */

interface Indexed {
  food: TextFood;
  /** 1 personal/recipe, 2 scanned, 3 local database. */
  tier: 1 | 2 | 3;
  core: string[];
  paren: string[];
  /** Brand and alternative names, for products only. */
  extra: string[];
  /** Two neighbouring core words written as one ("cornflakes"), with the words they cover. */
  joined: { stem: string; covers: number[] }[];
}

interface IndexedTemplate {
  template: TextTemplate;
  stems: string[];
}

export interface FoodIndex {
  foods: Indexed[];
  byId: Map<string, Indexed>;
  byName: Map<string, Indexed>;
  /** stem → foods with that stem in their name. */
  byStem: Map<string, Indexed[]>;
  /** skeleton → stems, for typos. */
  bySkeleton: Map<string, string[]>;
  stems: string[];
  templates: IndexedTemplate[];
}

const tierOf = (f: TextFood): 1 | 2 | 3 => (f.source === 'generic' ? 3 : f.source === 'user' || f.source === 'recipe' ? 1 : 2);

const words = (s: string) => fold(s).replace(/'/g, ' ').split(/[^a-z0-9%]+/).filter(Boolean);

export function buildFoodIndex(foods: TextFood[], templates: TextTemplate[] = []): FoodIndex {
  const index: FoodIndex = {
    foods: [],
    byId: new Map(),
    byName: new Map(),
    byStem: new Map(),
    bySkeleton: new Map(),
    stems: [],
    templates: templates.map((t) => ({ template: t, stems: contentStems(words(t.name)) })),
  };
  for (const food of foods) {
    const { core, paren } = nameParts(food.name);
    const tier = tierOf(food);
    const extra = tier === 3 ? [] : contentStems(words(`${food.brand ?? ''} ${food.altName ?? ''}`));
    const joined: Indexed['joined'] = [];
    const rawCore = words(food.name.replace(/\([^)]*\)/g, ' '));
    for (let k = 0; k + 1 < rawCore.length; k++) {
      const a = core.indexOf(stem(rawCore[k]!));
      const b = core.indexOf(stem(rawCore[k + 1]!));
      if (a >= 0 && b >= 0) joined.push({ stem: stem(rawCore[k]! + rawCore[k + 1]!), covers: [a, b] });
    }
    const item: Indexed = { food, tier, core, paren, extra, joined };
    index.foods.push(item);
    index.byId.set(food.id, item);
    const nameKey = fold(food.name);
    if (tier === 3 || !index.byName.has(nameKey)) index.byName.set(nameKey, item);
    for (const s of new Set([...core, ...paren, ...extra, ...joined.map((j) => j.stem)])) {
      const list = index.byStem.get(s);
      if (list) list.push(item);
      else index.byStem.set(s, [item]);
    }
  }
  index.stems = [...index.byStem.keys()];
  for (const s of index.stems) {
    const sk = skeleton(s);
    const list = index.bySkeleton.get(sk);
    if (list) list.push(s);
    else index.bySkeleton.set(sk, [s]);
  }
  return index;
}

// ------------------------------------------------------------------ defaults

const WATER_KEYS = new Set(WATER_PHRASES.map(phraseKey));

const DEFAULT_BY_KEY = new Map<string, DefaultRule>();
const DEFAULT_BY_SKELETON = new Map<string, DefaultRule>();
for (const rule of DEFAULTS) {
  for (const p of rule.phrases) {
    const key = phraseKey(p);
    DEFAULT_BY_KEY.set(key, rule);
    DEFAULT_BY_SKELETON.set(skeleton(key), rule);
  }
}
/** Longest keys first, for brands written next to a generic word ("biscotti oro saiwa"). */
const DEFAULT_KEYS = [...DEFAULT_BY_KEY.keys()].sort((a, b) => b.split(' ').length - a.split(' ').length || b.length - a.length);

function defaultName(rule: DefaultRule, unit: UnitKey | null, raw: boolean): string {
  if (unit && rule.byUnit?.[unit]) return rule.byUnit[unit]!;
  if (raw && rule.raw) return rule.raw;
  return rule.name;
}

const resolveDefault = (index: FoodIndex, rule: DefaultRule, ctx: MatchContext) =>
  index.byName.get(fold(defaultName(rule, ctx.unit, ctx.raw))) ?? null;

/**
 * The default for exactly these words. The same words misspelled ("nutela") count only
 * when nothing in the database carries them, so "cocco" never becomes "coca".
 */
function exactDefault(index: FoodIndex, phrase: string[], ctx: MatchContext, misspelled: boolean): Indexed | null {
  const key = phrase.join(' ');
  const rule = DEFAULT_BY_KEY.get(key) ?? (misspelled && key.length >= 5 ? DEFAULT_BY_SKELETON.get(skeleton(key)) : undefined);
  return rule ? resolveDefault(index, rule, ctx) : null;
}

/** A brand written next to words its food carries: "biscotti oro saiwa" → Biscotti secchi. */
function containedDefault(index: FoodIndex, phrase: string[], ctx: MatchContext): Indexed | null {
  const resolve = (rule: DefaultRule) => resolveDefault(index, rule, ctx);
  if (phrase.length < 2) return null;
  for (const k of DEFAULT_KEYS) {
    const parts = k.split(' ');
    if (parts.length >= phrase.length) continue;
    const at = phrase.findIndex((_, i) => parts.every((p, j) => phrase[i + j] === p));
    if (at < 0) continue;
    const target = resolve(DEFAULT_BY_KEY.get(k)!);
    if (!target) continue;
    const rest = phrase.filter((_, i) => i < at || i >= at + parts.length);
    const known = new Set([...target.core, ...target.paren]);
    if (rest.every((r) => known.has(r))) return target;
  }
  return null;
}

// ------------------------------------------------------------------ token similarity

/** Stems close to a written stem, with a quality: 1 same, 0.95 same spelling skeleton, 0.8 one typo. */
function similarStems(index: FoodIndex, s: string): Map<string, number> {
  const out = new Map<string, number>();
  if (index.byStem.has(s)) out.set(s, 1);
  const sk = skeleton(s);
  for (const other of index.bySkeleton.get(sk) ?? []) if (!out.has(other)) out.set(other, 0.95);
  if (out.size === 0 && sk.length >= 5) {
    const max = sk.length >= 8 ? 2 : 1;
    for (const other of index.stems) {
      const osk = skeleton(other);
      if (Math.abs(osk.length - sk.length) > max || osk.length < 4) continue;
      if (osk[0] !== sk[0]) continue;
      if (editDistance(sk, osk, max) <= max) out.set(other, 0.8);
    }
  }
  return out;
}

export interface Candidate {
  item: Indexed;
  coverF: number;
  quality: number;
  exact: boolean;
}

/** Scores one food against the written stems; null unless every written stem is covered. */
function score(item: Indexed, phrase: string[], sims: Map<string, number>[]): Candidate | null {
  const coreHit = new Set<number>();
  let total = 0;
  for (let p = 0; p < phrase.length; p++) {
    const sim = sims[p]!;
    let best = 0;
    item.core.forEach((c, k) => {
      const q = sim.get(c) ?? 0;
      if (q > 0) coreHit.add(k);
      if (q > best) best = q;
    });
    for (const j of item.joined) {
      const q = sim.get(j.stem) ?? 0;
      if (q > 0) j.covers.forEach((k) => coreHit.add(k));
      if (q > best) best = q;
    }
    for (const c of [...item.paren, ...item.extra]) best = Math.max(best, sim.get(c) ?? 0);
    if (best === 0) return null;
    total += best;
  }
  if (coreHit.size === 0) return null;
  const counted = item.core.filter((c) => !isNumericToken(c));
  const hits = [...coreHit].filter((k) => !isNumericToken(item.core[k]!)).length;
  const coverF = counted.length ? Math.min(1, hits / counted.length) : 1;
  const exact = coverF === 1 && phrase.length === counted.length;
  return { item, coverF, quality: total / phrase.length, exact };
}

function candidates(index: FoodIndex, phrase: string[]): Candidate[] {
  if (phrase.length === 0) return [];
  const sims = phrase.map((p) => similarStems(index, p));
  // Foods that share at least the rarest written stem.
  const pools = sims.map((sim) => {
    const set = new Set<Indexed>();
    for (const s of sim.keys()) for (const item of index.byStem.get(s) ?? []) set.add(item);
    return set;
  });
  if (pools.some((p) => p.size === 0)) return [];
  const smallest = pools.reduce((a, b) => (a.size <= b.size ? a : b));
  const out: Candidate[] = [];
  for (const item of smallest) {
    const c = score(item, phrase, sims);
    if (c) out.push(c);
  }
  return out;
}

// ------------------------------------------------------------------ public matching

export interface MatchContext {
  unit: UnitKey | null;
  /** The amount is a weight or a pack: prefer the raw/dry food ("80 g di pasta"). */
  raw: boolean;
}

export interface MatchResult {
  food: TextFood | null;
  template: TextTemplate | null;
  via: MatchVia;
  /** Coverage of the food name by the written words, 0..1 (1 for aliases and defaults). */
  coverF: number;
}

const labelUnitBonus = (f: TextFood, unit: UnitKey | null) =>
  unit && f.servingLabel && fold(f.servingLabel).split(/\s+/)[0]!.startsWith(unit.slice(0, 5)) ? 1 : 0;

function rank(list: Candidate[], ctx: MatchContext): Candidate[] {
  const cook = (c: Candidate) => {
    const p = c.item.paren;
    if (p.includes('crud') || p.includes('secc')) return ctx.raw ? 1 : -1;
    if (p.includes('cott') || p.includes('lessat')) return ctx.raw ? -1 : 1;
    return 0;
  };
  return [...list].sort(
    (a, b) =>
      b.coverF - a.coverF ||
      Number(b.exact) - Number(a.exact) ||
      labelUnitBonus(b.item.food, ctx.unit) - labelUnitBonus(a.item.food, ctx.unit) ||
      b.quality - a.quality ||
      cook(b) - cook(a) ||
      a.item.paren.length - b.item.paren.length ||
      b.item.food.useCount - a.item.food.useCount ||
      a.item.food.name.length - b.item.food.name.length,
  );
}

/** Content stems of written words, minus describing words nothing in the database carries. */
function softPhrase(phrase: string[]): string[] {
  const out: string[] = [];
  for (let k = 0; k < phrase.length; k++) {
    const p = phrase[k]!;
    if (p === 'senz') {
      k++; // "senza zucchero": dropped together
      continue;
    }
    if (!SOFT_STEMS.has(p)) out.push(p);
  }
  return out;
}

function pick(index: FoodIndex, phrase: string[], ctx: MatchContext, rules: TextRules, allowSoft: boolean): MatchResult | null {
  const key = phrase.join(' ');
  if (!key) return null;
  if (WATER_KEYS.has(key)) return { food: null, template: null, via: 'water', coverF: 1 };

  // 1. Learned aliases: "cornetto" → Cornetto alla crema.
  const aliasId = rules.alias.get(key) ?? fuzzyAlias(rules, key);
  const aliased = aliasId ? index.byId.get(aliasId) : undefined;
  if (aliased) return { food: aliased.food, template: null, via: 'alias', coverF: 1 };

  // 2. Pasti abituali named in full.
  const tpl = index.templates.find((t) => t.stems.length > 0 && t.stems.join(' ') === key);
  if (tpl) return { food: null, template: tpl.template, via: 'template', coverF: 1 };

  const all = candidates(index, phrase);
  if (all.length) {
    // 3. Personal foods and recipes, then scanned products: only when they fit the words well.
    for (const tier of [1, 2] as const) {
      const fit = rank(all.filter((c) => c.item.tier === tier && c.coverF >= 0.6), ctx);
      if (fit[0]) return { food: fit[0].item.food, template: null, via: tier === 1 ? 'personal' : 'scanned', coverF: fit[0].coverF };
    }
  }
  // 4. The most common meaning of short words and brands.
  const target = exactDefault(index, phrase, ctx, all.length === 0);
  if (target) return { food: target.food, template: null, via: 'database', coverF: 1 };
  // 5. The local database, best coverage first.
  const generic = rank(all.filter((c) => c.item.tier === 3), ctx);
  if (generic[0]) return { food: generic[0].item.food, template: null, via: 'database', coverF: generic[0].coverF };
  const brand = containedDefault(index, phrase, ctx);
  if (brand) return { food: brand.food, template: null, via: 'database', coverF: 1 };

  if (allowSoft) {
    const soft = softPhrase(phrase);
    if (soft.length > 0 && soft.length < phrase.length) return pick(index, soft, ctx, rules, false);
  }
  return null;
}

function fuzzyAlias(rules: TextRules, key: string): string | undefined {
  if (key.length < 6 || rules.alias.size === 0) return undefined;
  const sk = skeleton(key);
  for (const [k, id] of rules.alias) {
    if (Math.abs(k.length - key.length) <= 1 && editDistance(skeleton(k), sk, 1) <= 1) return id;
  }
  return undefined;
}

/** Matches folded written words (stopwords included) to a food, a template or water. */
export function matchWords(index: FoodIndex, written: string[], ctx: MatchContext, rules: TextRules): MatchResult | null {
  return pick(index, contentStems(written), ctx, rules, true);
}

/** True when the words form a food name on their own, tightly (used to keep "pasta e fagioli" whole). */
export function isTightMatch(index: FoodIndex, written: string[], rules: TextRules): boolean {
  const phrase = contentStems(written);
  if (phrase.length < 2) return false;
  const m = pick(index, phrase, { unit: null, raw: false }, rules, false);
  return !!m && (m.via !== 'database' && m.via !== 'personal' && m.via !== 'scanned' ? true : m.coverF >= 0.75);
}
