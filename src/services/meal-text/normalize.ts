/**
 * Text helpers for the meal parser: folding, tokens, Italian stems and a spelling
 * skeleton for typos. Everything is deterministic and works offline.
 */

/** Lower case, no accents, typographic apostrophes made plain. */
export function fold(s: string): string {
  return s
    .replace(/[’‘`´]/g, "'")
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

export type TokenKind = 'word' | 'num' | 'sep';

export interface Token {
  /** Text as written in the sentence. */
  surface: string;
  /** Folded, apostrophe removed. */
  norm: string;
  kind: TokenKind;
  start: number;
  end: number;
}

// Numbers (with decimals and an optional %), words with an optional trailing apostrophe
// ("po'", "d'", "un'"), and separators.
const TOKEN_RE = /(\d+(?:[.,]\d+)?%?)|([\p{L}]+'?)|([,;:+&/()!?.\n])/gu;

export function tokenize(text: string): Token[] {
  // Same-length replacements, so token positions still point into the original text.
  const src = text.replace(/[’‘`´]/g, "'").replace(/\bq\.\s?b\.?/gi, (m) => 'qb' + ' '.repeat(m.length - 2));
  const out: Token[] = [];
  for (const m of src.matchAll(TOKEN_RE)) {
    const surface = m[0];
    const start = m.index ?? 0;
    const kind: TokenKind = m[1] ? 'num' : m[2] ? 'word' : 'sep';
    const norm = kind === 'sep' ? surface : fold(surface).replace(/'/g, '');
    out.push({ surface, norm, kind, start, end: start + surface.length });
  }
  return out;
}

/** Function words that never name a food. */
export const STOPWORDS = new Set([
  'di', 'del', 'dello', 'della', 'dell', 'dei', 'degli', 'delle', 'd', 'da', 'dal', 'dallo', 'dalla', 'dall', 'dai', 'dagli', 'dalle',
  'a', 'al', 'allo', 'alla', 'all', 'ai', 'agli', 'alle', 'in', 'nel', 'nello', 'nella', 'nell', 'nei', 'negli', 'nelle',
  'con', 'col', 'coi', 'su', 'sul', 'sullo', 'sulla', 'sull', 'sui', 'sugli', 'sulle', 'per', 'tra', 'fra',
  'il', 'lo', 'la', 'l', 'i', 'gli', 'le', 'un', 'uno', 'una', 'e', 'ed', 'o', 'sott', 'tipo',
]);

/**
 * Word-level synonyms, applied before stemming on both the sentence and food names.
 * Pasta shapes all mean "pasta" for the database, which names dishes by "spaghetti".
 */
const SYNONYMS: Record<string, string> = {
  spaghetti: 'pasta', spaghettini: 'pasta', spaghettoni: 'pasta', penne: 'pasta', pennette: 'pasta', fusilli: 'pasta',
  rigatoni: 'pasta', maccheroni: 'pasta', linguine: 'pasta', bavette: 'pasta', tagliatelle: 'pasta', fettuccine: 'pasta',
  farfalle: 'pasta', paccheri: 'pasta', orecchiette: 'pasta', trofie: 'pasta', bucatini: 'pasta', tortiglioni: 'pasta',
  conchiglie: 'pasta', ditalini: 'pasta', sedanini: 'pasta', mafalde: 'pasta', tagliolini: 'pasta', pappardelle: 'pasta',
  casarecce: 'pasta', strozzapreti: 'pasta', calamarata: 'pasta', scialatielli: 'pasta', vermicelli: 'pasta',
  gramigna: 'pasta', maltagliati: 'pasta', pici: 'pasta', garganelli: 'pasta', mezzemaniche: 'pasta', gnocchetti: 'pasta',
  cappuccio: 'cappuccino', cappucci: 'cappuccino', cappuccini: 'cappuccino',
  espresso: 'caffe', espressi: 'caffe', caffe: 'caffe',
  brioche: 'cornetto', brioches: 'cornetto', croissant: 'cornetto', croissants: 'cornetto',
  the: 'te', tea: 'te',
  cioccolatino: 'pralina', cioccolatini: 'pralina',
  cocomero: 'anguria', cocomeri: 'anguria',
  evo: 'extravergine',
  yoghurt: 'yogurt', iogurt: 'yogurt',
  wurstel: 'wurstel', wurstels: 'wurstel',
  hamburgher: 'hamburger',
  verdura: 'verdure',
  insalate: 'insalata',
  tramezzini: 'tramezzino',
  merendine: 'merendina',
};

/** Words whose stems would collide with another food. */
const STEM_EXCEPTIONS: Record<string, string> = {
  pesce: 'pesce', pesci: 'pesce', cacao: 'cacao', te: 'te', tè: 'te', the: 'te', uva: 'uva', kiwi: 'kiwi', sushi: 'sushi',
  mais: 'mais', ananas: 'ananas', hummus: 'hummus', tofu: 'tofu', menta: 'menta', tonica: 'tonica', tacos: 'taco', nachos: 'nacho',
};

/** Italian light stemmer: plural/gender endings away, at least three letters kept. */
export function stem(word: string): string {
  const w0 = SYNONYMS[word] ?? word;
  if (STEM_EXCEPTIONS[w0]) return STEM_EXCEPTIONS[w0];
  let w = w0;
  // Foreign plurals (crackers, nuggets, pancakes): Italian words almost never end in s.
  if (w.length > 4 && w.endsWith('s')) w = w.slice(0, -1);
  // pesche → pesc, funghi → fung, gnocchi → gnocc.
  w = w.replace(/([cg])h[ei]$/, '$1');
  while (w.length > 3 && /[aeiou]$/.test(w)) w = w.slice(0, -1);
  return w;
}

/** Spelling skeleton for typos: k→c, y/j→i, w→v, ph→f, no h, no double letters. */
export function skeleton(s: string): string {
  return s
    .replace(/ph/g, 'f')
    .replace(/k/g, 'c')
    .replace(/[yj]/g, 'i')
    .replace(/w/g, 'v')
    .replace(/h/g, '')
    .replace(/(.)\1+/g, '$1');
}

/** Levenshtein distance, giving up (returning max+1) once it exceeds `max`. */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      cur.push(v);
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length]!;
}

/** Content stems of a folded phrase: stopwords out, synonyms in, stems. */
export function contentStems(words: string[]): string[] {
  return words.filter((w) => w && !STOPWORDS.has(w)).map(stem);
}

/** Splits a food name into main words and the words in brackets ("(cotta)"). */
export function nameParts(name: string): { core: string[]; paren: string[] } {
  const f = fold(name);
  const paren: string[] = [];
  const core = f.replace(/\(([^)]*)\)/g, (_, inner: string) => {
    paren.push(...inner.split(/[^a-z0-9%]+/));
    return ' ';
  });
  const words = (s: string) => s.replace(/'/g, ' ').split(/[^a-z0-9%]+/).filter(Boolean);
  return {
    core: contentStems(words(core)),
    paren: contentStems(paren.flatMap((p) => words(p))),
  };
}

/** Canonical key of a phrase (stems joined), used by aliases and curated defaults. */
export function phraseKey(text: string): string {
  const words = fold(text).replace(/'/g, ' ').split(/[^a-z0-9%]+/).filter(Boolean);
  return contentStems(words).join(' ');
}

export const isNumericToken = (t: string): boolean => /^\d/.test(t);
