import { parseLocaleNumber } from '@/utils/text';
import {
  APPROXIMATORS,
  CONNECTORS,
  COUNT_PHRASES,
  FILLERS,
  LEADING_ARTICLES,
  MEAL_PHRASES,
  MEAL_PREPOSITIONS,
  PARTITIVES,
  PLACE_PREPOSITIONS,
  PLACES,
  PLURAL_UNIT_WORDS,
  SIZE_BEFORE_ONLY,
  SIZE_WORDS,
  TIME_PREPOSITIONS,
  UNIT_BY_ABBREVIATION,
  UNIT_BY_WORD,
  VAGUE_PHRASES,
  WEEKDAYS,
  numberWord,
  type UnitDef,
} from './lexicon';
import { tokenize, type Token } from './normalize';
import type { ParsedItem, ParsedMeal, ParsedSentence, VagueKey } from './types';

/**
 * Step 2 of "Scrivi cosa hai mangiato": splits a sentence into foods, quantities and
 * units, plus the meal and the day. It only copies words of the sentence: it never
 * picks a database food or computes grams. `knows` (optional) tells whether some words
 * form a known food name, so "pizza quattro formaggi" is not cut at "quattro".
 */
export interface ParseOptions {
  now?: Date;
  knows?: (words: string[]) => boolean;
}

/** Internal: a parsed item plus whether it may merge with the previous one. */
export interface SegmentItem extends ParsedItem {
  joinable: boolean;
}

const SORTED_MEAL_PHRASES = [...MEAL_PHRASES].sort((a, b) => b.words.length - a.words.length);
const SORTED_VAGUE = [...VAGUE_PHRASES].sort((a, b) => b.words.length - a.words.length);
const SORTED_COUNTS = [...COUNT_PHRASES].sort((a, b) => b.words.length - a.words.length);

/** Meal from a clock time ("verso le 11" → spuntino di metà mattina). */
export function mealFromTime(time: string): ParsedMeal {
  const [h = 0, m = 0] = time.split(':').map(Number);
  const minutes = h * 60 + m;
  if (minutes >= 300 && minutes < 630) return 'breakfast';
  if (minutes >= 630 && minutes < 720) return 'morning_snack';
  if (minutes >= 720 && minutes < 900) return 'lunch';
  if (minutes >= 900 && minutes < 1110) return 'afternoon_snack';
  if (minutes >= 1110 && minutes < 1320) return 'dinner';
  return 'evening_snack';
}

export function parseMealText(text: string, options: ParseOptions = {}): ParsedSentence & { items: SegmentItem[] } {
  const now = options.now ?? new Date();
  const tokens = tokenize(text);
  const used = tokens.map(() => false);
  const word = (i: number): string | null => (tokens[i] && tokens[i]!.kind === 'word' && !used[i] ? tokens[i]!.norm : null);
  const matchAt = (i: number, seq: string[]) => seq.every((w, k) => word(i + k) === w);
  const surface = (from: number, to: number) => text.slice(tokens[from]!.start, tokens[to]!.end);

  let meal: ParsedMeal | null = null;
  let weakMeal: ParsedMeal | null = null;
  let dayOffset: number | null = null;
  let time: string | null = null;
  let mealText: string | null = null;
  let dayText: string | null = null;

  // ---- meal and day words ("ieri sera", "a pranzo", "stamattina")
  for (let i = 0; i < tokens.length; i++) {
    for (const p of SORTED_MEAL_PHRASES) {
      if (!matchAt(i, p.words)) continue;
      const end = i + p.words.length - 1;
      let start = i;
      const prev = word(i - 1);
      if ((p.meal || p.weakMeal) && prev && MEAL_PREPOSITIONS.has(prev)) start = i - 1;
      for (let k = start; k <= end; k++) used[k] = true;
      const said = surface(start, end);
      if (p.meal && meal == null) {
        meal = p.meal;
        mealText = said;
      }
      if (p.weakMeal && weakMeal == null) {
        weakMeal = p.weakMeal;
        if (!mealText) mealText = said;
      }
      if (p.day != null && dayOffset == null) {
        dayOffset = p.day;
        dayText = said;
      }
      i = end;
      break;
    }
  }

  // ---- weekdays ("domenica a pranzo", "lunedì scorso")
  for (let i = 0; i < tokens.length; i++) {
    const w = word(i);
    if (w == null || !(w in WEEKDAYS) || dayOffset != null) continue;
    const back = (now.getDay() - WEEKDAYS[w]! + 7) % 7;
    let offset = back === 0 ? 0 : -back;
    let end = i;
    const next = word(i + 1);
    if (next === 'scorso' || next === 'scorsa') {
      if (offset === 0) offset = -7;
      end = i + 1;
    }
    let start = i;
    const prev = word(i - 1);
    if (prev && ['di', 'lo', 'la', 'il', 'questo', 'questa'].includes(prev)) start = i - 1;
    for (let k = start; k <= end; k++) used[k] = true;
    dayOffset = offset;
    dayText = surface(start, end);
  }

  // ---- clock times ("verso le 11", "alle 13:30", "intorno alle otto")
  for (let i = 0; i < tokens.length; i++) {
    const w = word(i);
    if (w == null || !TIME_PREPOSITIONS.has(w)) continue;
    let k = i + 1;
    while (word(k) === 'le' || word(k) === 'alle' || word(k) === 'l' || word(k) === 'ore') k++;
    const t = tokens[k];
    if (!t || used[k]) continue;
    let hour: number | null = null;
    let minute = 0;
    if (t.kind === 'num' && !t.norm.endsWith('%')) {
      const [h, m] = t.norm.split(/[.,]/);
      hour = Number(h);
      if (m) minute = Number(m.padEnd(2, '0').slice(0, 2));
    } else if (t.kind === 'word') {
      hour = numberWord(t.norm);
    }
    if (hour == null || !Number.isInteger(hour) || hour < 0 || hour > 24) continue;
    let end = k;
    if (tokens[k + 1]?.norm === ':' && tokens[k + 2]?.kind === 'num') {
      minute = Number(tokens[k + 2]!.norm);
      end = k + 2;
    }
    if (word(end + 1) === 'e' && (word(end + 2) === 'mezza' || word(end + 2) === 'mezzo')) {
      minute = 30;
      end += 2;
    }
    const tail = [word(end + 1), word(end + 2)].join(' ');
    if ((tail === 'di sera' || tail === 'del pomeriggio' || tail === 'di pomeriggio') && hour < 12) {
      hour += 12;
      end += 2;
    } else if (tail === 'di mattina' || tail === 'di notte') {
      end += 2;
    }
    for (let x = i; x <= end; x++) used[x] = true;
    time = `${String(hour % 24).padStart(2, '0')}:${String(Math.min(59, minute)).padStart(2, '0')}`;
  }

  // ---- places ("al bar", "in ufficio") and filler words
  for (let i = 0; i < tokens.length; i++) {
    const w = word(i);
    if (w == null) continue;
    if (PLACE_PREPOSITIONS.has(w) && word(i + 1) && PLACES.has(word(i + 1)!)) {
      used[i] = used[i + 1] = true;
      i++;
      continue;
    }
    if (FILLERS.has(w)) used[i] = true;
  }

  const resolvedMeal = meal ?? weakMeal ?? (time ? mealFromTime(time) : null);

  // ---- segments: split on punctuation and connectors
  type Seg = { idx: number[]; joinable: boolean };
  const segments: Seg[] = [];
  let cur: Seg = { idx: [], joinable: false };
  const close = (joinable: boolean) => {
    if (cur.idx.length) segments.push(cur);
    cur = { idx: [], joinable };
  };
  for (let i = 0; i < tokens.length; i++) {
    if (used[i]) continue;
    const t = tokens[i]!;
    if (t.kind === 'sep') {
      close([',', '+', '&', '/'].includes(t.norm) && cur.idx.length > 0);
      continue;
    }
    const w = t.norm;
    if (t.kind === 'word') {
      // "più o meno" is an approximation, not "più".
      if (w === 'piu' && word(i + 1) === 'o' && word(i + 2) === 'meno') {
        used[i] = used[i + 1] = true;
        tokens[i + 2] = { ...tokens[i + 2]!, norm: 'circa' };
        continue;
      }
      // "sui 200 grammi" = circa 200 grammi.
      if ((w === 'sui' || w === 'sulle' || w === 'sugli') && tokens[i + 1]?.kind === 'num') {
        tokens[i] = { ...t, norm: 'circa' };
        cur.idx.push(i);
        continue;
      }
      // "un etto e mezzo", "due e mezzo": not a connector.
      const prevTok = cur.idx.length ? tokens[cur.idx[cur.idx.length - 1]!]! : null;
      const prevIsQuantity = !!prevTok && (prevTok.kind === 'num' || numberWord(prevTok.norm) != null || UNIT_BY_WORD.has(prevTok.norm) || UNIT_BY_ABBREVIATION.has(prevTok.norm));
      if (w === 'e' && (word(i + 1) === 'mezzo' || word(i + 1) === 'mezza') && prevIsQuantity) {
        cur.idx.push(i);
        continue;
      }
      if (CONNECTORS.has(w)) {
        close(cur.idx.length > 0);
        continue;
      }
    }
    cur.idx.push(i);
  }
  close(false);

  const items: SegmentItem[] = [];
  for (const seg of segments) {
    // Each token remembers its place, so food words around a removed meal word are not glued back.
    const segTokens = seg.idx.map((i) => ({ ...tokens[i]!, orig: i }));
    const parsed = parseSegment(text, segTokens, options.knows);
    parsed.forEach((item, k) => {
      const hasQty = item.count != null || item.vague != null || item.unit != null;
      if (!item.foodText) {
        // A quantity on its own ("sushi, circa 12 pezzi"): it belongs to the food before.
        const prev = items[items.length - 1];
        if (hasQty && prev && prev.count == null && prev.vague == null && prev.unit == null) {
          prev.count = item.count;
          prev.vague = item.vague;
          prev.unit = item.unit;
          prev.size = item.size !== 1 ? item.size : prev.size;
          prev.approximate = prev.approximate || item.approximate;
          prev.quantityText = item.quantityText;
          prev.unitText = item.unitText;
        }
        return;
      }
      items.push({ ...item, joinable: k === 0 && seg.joinable && !hasQty });
    });
  }

  return { items, meal: resolvedMeal, dayOffset, time, mealText, dayText };
}

// ------------------------------------------------------------------ one segment

const isNum = (t: Token | undefined) => !!t && t.kind === 'num' && !t.norm.endsWith('%');
const isCountWord = (t: Token | undefined) => !!t && (isNum(t) || (t.kind === 'word' && numberWord(t.norm) != null));

function readVague(tokens: Token[], i: number): { value: VagueKey; end: number } | null {
  for (const p of SORTED_VAGUE) {
    if (p.words.every((w, k) => tokens[i + k]?.kind === 'word' && tokens[i + k]!.norm === w)) {
      return { value: p.value, end: i + p.words.length };
    }
  }
  return null;
}

function readCount(tokens: Token[], i: number): { value: number; end: number } | null {
  for (const p of SORTED_COUNTS) {
    if (p.words.every((w, k) => tokens[i + k]?.kind === 'word' && tokens[i + k]!.norm === w)) {
      let end = i + p.words.length;
      if (tokens[end] && PARTITIVES.has(tokens[end]!.norm) && p.value >= 2) end++;
      return { value: p.value, end };
    }
  }
  const t = tokens[i];
  if (!t) return null;
  let value: number | null = null;
  if (isNum(t)) value = parseLocaleNumber(t.norm);
  else if (t.kind === 'word') value = numberWord(t.norm);
  if (value == null) return null;
  let end = i + 1;
  if (tokens[end]?.norm === 'e' && (tokens[end + 1]?.norm === 'mezzo' || tokens[end + 1]?.norm === 'mezza') && value >= 1) {
    value += 0.5;
    end += 2;
  }
  return { value, end };
}

/** A unit word at i. Abbreviations only right after a number; household units need "di". */
function readUnit(tokens: Token[], i: number, afterNumber: boolean): { unit: UnitDef; end: number; plural: boolean } | null {
  const t = tokens[i];
  if (!t || t.kind !== 'word') return null;
  const abbr = afterNumber ? UNIT_BY_ABBREVIATION.get(t.norm) : undefined;
  const def = abbr ?? UNIT_BY_WORD.get(t.norm);
  if (!def) return null;
  let end = i + 1;
  if (!def.explicit) {
    // "fette biscottate" is a food, "fette di pane" a unit: the unit needs "di" (maybe after
    // a size), or must close the words after a number ("sushi, 12 pezzi").
    let k = end;
    if (tokens[k] && SIZE_WORDS[tokens[k]!.norm] != null) k++;
    const next = tokens[k];
    if (next ? !PARTITIVES.has(next.norm) : !afterNumber && !isCountWord(tokens[i - 1])) return null;
  }
  return { unit: def, end, plural: PLURAL_UNIT_WORDS.has(t.norm) };
}

type SegToken = Token & { orig: number };

function parseSegment(text: string, tokens: SegToken[], knows?: (words: string[]) => boolean): ParsedItem[] {
  const out: ParsedItem[] = [];
  const span = (from: number, to: number) => (from <= to ? text.slice(tokens[from]!.start, tokens[to]!.end) : null);
  let i = 0;
  while (i < tokens.length) {
    let approximate = false;
    let count: number | null = null;
    let vague: VagueKey | null = null;
    let size = 1;
    let sizeWord: string | null = null;
    let qtyFrom = -1;
    let qtyTo = -1;

    // Approximators and articles before the quantity.
    while (i < tokens.length) {
      const w = tokens[i]!.norm;
      if (APPROXIMATORS.has(w) && (w !== 'tipo' || isNum(tokens[i + 1]) || numberWord(tokens[i + 1]?.norm ?? '') != null)) {
        approximate = true;
        i++;
      } else if (LEADING_ARTICLES.has(w) && numberWord(w) == null && !readVague(tokens, i)) {
        i++;
      } else break;
    }

    // Quantity: a vague word or a number.
    const vg = readVague(tokens, i);
    const ct = vg ? null : readCount(tokens, i);
    let afterNumber = false;
    if (vg) {
      vague = vg.value;
      qtyFrom = i;
      qtyTo = vg.end - 1;
      i = vg.end;
    } else if (ct) {
      count = ct.value;
      qtyFrom = i;
      qtyTo = ct.end - 1;
      afterNumber = isNum(tokens[i]);
      i = ct.end;
    }

    // Size, unit, size, partitive: "un bel piatto abbondante di".
    if (tokens[i] && SIZE_WORDS[tokens[i]!.norm] != null && readUnit(tokens, i + 1, false)) {
      size = SIZE_WORDS[tokens[i]!.norm]!;
      i++;
    }
    const un = readUnit(tokens, i, afterNumber);
    let unitFrom = -1;
    let unitTo = -1;
    if (un) {
      unitFrom = i;
      unitTo = i;
      i = un.end;
      if (vague === 'qualche') {
        vague = null;
        count = 3;
      } else if (count == null && vague == null) {
        count = un.plural ? 2 : 1;
      }
      if (tokens[i]?.norm === 'e' && (tokens[i + 1]?.norm === 'mezzo' || tokens[i + 1]?.norm === 'mezza')) {
        count = (count ?? 1) + 0.5;
        unitTo = i + 1;
        i += 2;
      }
      if (tokens[i] && SIZE_WORDS[tokens[i]!.norm] != null) {
        size *= SIZE_WORDS[tokens[i]!.norm]!;
        unitTo = i;
        i++;
      }
    }
    while (tokens[i] && (PARTITIVES.has(tokens[i]!.norm) || (LEADING_ARTICLES.has(tokens[i]!.norm) && numberWord(tokens[i]!.norm) == null))) i++;

    // Food words, up to where a new quantity starts.
    const foodFrom = i;
    let foodTo = i - 1;
    let postfix: { count: number; unit: UnitDef | null; from: number; to: number } | null = null;
    while (i < tokens.length) {
      const t = tokens[i]!;
      if (i > foodFrom) {
        // "petto di pollo 150 g", "pasta 80": a quantity after the food, at the end.
        if (isNum(t)) {
          const value = parseLocaleNumber(t.norm);
          const u = tokens[i + 1] ? (UNIT_BY_ABBREVIATION.get(tokens[i + 1]!.norm) ?? UNIT_BY_WORD.get(tokens[i + 1]!.norm)) : undefined;
          const unitAtEnd = u?.explicit && (i + 2 >= tokens.length || !PARTITIVES.has(tokens[i + 2]!.norm));
          if (value != null && count == null && vague == null && (unitAtEnd || i + 1 >= tokens.length)) {
            postfix = { count: value, unit: unitAtEnd ? u! : null, from: i, to: unitAtEnd ? i + 1 : i };
            i = postfix.to + 1;
            break;
          }
          break;
        }
        if (readVague(tokens, i) && !(knows && knows(tokens.slice(foodFrom).map((x) => x.norm)))) break;
        const nw = t.kind === 'word' ? numberWord(t.norm) : null;
        if (nw != null && !(knows && knows(tokens.slice(foodFrom).map((x) => x.norm)))) break;
      }
      foodTo = i;
      i++;
    }

    // A size word closing the food ("due birre medie", "pasta abbondante").
    if (foodTo >= foodFrom) {
      const last = tokens[foodTo]!.norm;
      if (SIZE_WORDS[last] != null && !SIZE_BEFORE_ONLY.has(last) && foodTo > foodFrom) {
        size *= SIZE_WORDS[last]!;
        sizeWord = last;
        foodTo--;
      }
    }

    let unit = un?.unit ?? null;
    if (postfix) {
      count = postfix.count;
      if (postfix.unit) unit = postfix.unit;
      else if (postfix.count > 10) unit = UNIT_BY_ABBREVIATION.get('g')!;
      qtyFrom = postfix.from;
      qtyTo = postfix.from;
      unitFrom = postfix.unit ? postfix.to : -1;
      unitTo = unitFrom;
    }

    const foodTokens = foodTo >= foodFrom ? tokens.slice(foodFrom, foodTo + 1) : [];
    const kept = foodTokens.filter((t) => t.kind === 'word' || (t.kind === 'num' && t.norm.endsWith('%')));
    out.push({
      foodText: foodTokens.length
        ? foodTokens.every((t, k) => k === 0 || t.orig === foodTokens[k - 1]!.orig + 1)
          ? text.slice(foodTokens[0]!.start, foodTokens[foodTokens.length - 1]!.end)
          : foodTokens.map((t) => t.surface).join(' ')
        : '',
      quantityText: qtyFrom >= 0 ? span(qtyFrom, qtyTo) : null,
      unitText: unitFrom >= 0 ? span(unitFrom, unitTo) : null,
      count,
      vague,
      unit: unit?.key ?? null,
      size,
      sizeWord,
      approximate,
      tokens: kept.map((t) => t.norm),
      surfaces: kept.map((t) => t.surface),
      foodStart: foodTokens[0]?.start ?? -1,
      foodEnd: foodTokens[foodTokens.length - 1]?.end ?? -1,
    });
    if (i === foodFrom && foodTo < foodFrom && qtyFrom < 0 && unitFrom < 0) i++; // nothing consumed: skip the token
  }
  return out;
}
