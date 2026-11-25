import type { NutrientKey, NutrientValues, ValueSources } from '@/types/domain';
import { completeNutrients, roundTo, toPer100 } from '@/services/nutrition/calc';
import { validatePer100, type ValidationIssue } from '@/services/nutrition/validation';
import type { OcrDocument, OcrFrame, OcrLine } from './types';

/**
 * Deterministic parser for EU-style nutrition declarations (Reg. 1169/2011) read by OCR.
 *
 * 1. Rebuild table rows from line geometry (labels and numbers are often separate OCR
 *    blocks), compensating the skew of the photo.
 * 2. Find the table region from header and nutrient keywords; text outside it
 *    (ingredients, marketing copy) is ignored - this is the "auto crop".
 * 3. Detect value columns (per 100 g / 100 ml / per serving / per package; %RI ignored).
 * 4. Match every row to a nutrient with multilingual synonyms and read its numbers,
 *    units and "<" bounds, assigning them to columns by position.
 * 5. Validate: nothing is corrected silently; anomalies are returned as issues.
 */

// ------------------------------------------------------------------ types

export type ColumnBasis = 'per100g' | 'per100ml' | 'serving' | 'package' | 'unknown';

export interface LabelColumn {
  index: number;
  basis: ColumnBasis;
  /** For serving / package columns: the quantity the column refers to, when printed. */
  quantity: number | null;
  quantityUnit: 'g' | 'ml' | null;
  header: string | null;
  xCenter: number | null;
}

export interface ParsedCell {
  value: number;
  /** "<0,5 g" style declarations. value holds 0, bound holds 0.5. */
  lessThan: number | null;
  raw: string;
}

export interface ParsedNutrientRow {
  nutrient: NutrientKey;
  label: string;
  /** One entry per column; null when the column has no value on this row. */
  cells: (ParsedCell | null)[];
  confidence: number | null;
}

export interface ParsedLabel {
  columns: LabelColumn[];
  rows: ParsedNutrientRow[];
  basisUnit: 'g' | 'ml';
  servingSize: { amount: number; unit: 'g' | 'ml'; label: string | null } | null;
  packageSize: { amount: number; unit: 'g' | 'ml' } | null;
  /** Bounding box of the nutrition table in image pixels, when geometry is known. */
  region: OcrFrame | null;
  /** 0..1: share of the core nutrients found in the default column. */
  score: number;
  defaultColumn: number;
  ingredientsText: string | null;
  rawText: string;
}

export interface LabelExtraction {
  per100: NutrientValues;
  sources: ValueSources;
  basis: '100g' | '100ml';
  issues: ValidationIssue[];
  /** Nutrients printed as "< x". */
  boundedFields: NutrientKey[];
}

// ------------------------------------------------------------------ text helpers

const norm = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ß/g, 'ss');

/** Fixes the OCR confusions that matter inside numbers (O->0, l/I->1, S->5 next to digits). */
export function repairNumericNoise(text: string): string {
  return text
    .replace(/(?<=\d)[oO](?=[\d,.\s]|$)/g, '0')
    .replace(/(?<=[\s(<])[oO](?=[,.]\d)/g, '0')
    .replace(/(?<=\d)[lI|](?=\d)/g, '1')
    .replace(/(?<=\d[,.])[oO]/g, '0')
    .replace(/(?<=\d)S(?=\d)/g, '5');
}

// ------------------------------------------------------------------ nutrient dictionary

interface NutrientPattern {
  key: NutrientKey | 'ignore';
  test: RegExp;
  exclude?: RegExp;
}

/** Order matters: sub-rows and look-alikes are tested before their parents. */
const NUTRIENT_PATTERNS: NutrientPattern[] = [
  { key: 'cholesterol', test: /cholest|colester|colesterol/ },
  {
    key: 'ignore',
    test: /monoinsat|polinsat|polyinsat|mono-?unsat|poly-?unsat|monoinsatur|mehrfach|einfach|insaturi|unsaturat|insatur|trans|omega|polioli|polyol|amido|starch|amidon|starke|lattosio|lactose|alcol|alcohol|vitamin|calcio|calcium|ferro|iron|magnesio|potassio|fosforo|zinco|caffeina|caffeine|taurin|acqua\b|water\b|eau\b/,
  },
  { key: 'saturatedFat', test: /satur|gesatt|saturad|saturi|saturat|sature/ },
  { key: 'sugars', test: /zuccher|sugar|sucre|zucker|azucar|acucar|suiker/ },
  { key: 'fiber', test: /fibr|fiber|ballast|fibra|vezel|fibres/ },
  { key: 'protein', test: /protei|eiwei|eiwit|proteina/ },
  { key: 'sodium', test: /sodio|sodium|natrium/ },
  { key: 'salt', test: /\bsale\b|\bsalt\b|\bsel\b|\bsalz\b|\bsal\b|\bzout\b/ },
  { key: 'carbs', test: /carboid|carbohyd|glucid|kohlenhy|hidratos|hydrates|koolhyd|carboidrati|carbs\b/ },
  { key: 'fat', test: /grass|\bfat\b|fats\b|lipid|matieres grasses|\bfett\b|grasas|gordura|vetten|total fat/ },
  { key: 'energyKcal', test: /energ|brennwert|valore energetico|valeur energetique|calorie|\bkcal\b|\bkj\b/ },
];

function matchNutrient(label: string): NutrientKey | 'ignore' | null {
  const n = norm(label);
  for (const p of NUTRIENT_PATTERNS) {
    if (p.test.test(n) && !(p.exclude && p.exclude.test(n))) return p.key;
  }
  return null;
}

const HEADER_RE =
  /valori nutrizionali|dichiarazione nutrizionale|informazioni nutrizionali|nutrition(al)? (facts|information|declaration)|naehrwert|nahrwert|valeurs nutritionnelles|informacion nutricional|voedingswaarde|valori medi|average values|per 100|pro 100|pour 100|por 100/;

// ------------------------------------------------------------------ geometry: rows

interface Cell {
  text: string;
  x: number;
  width: number;
  confidence: number | null;
}

interface Row {
  yc: number;
  height: number;
  cells: Cell[];
  frame: OcrFrame | null;
}

const median = (values: number[]): number => {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

function unionFrame(a: OcrFrame | null, b: OcrFrame | null): OcrFrame | null {
  if (!a) return b;
  if (!b) return a;
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  };
}

/**
 * Groups OCR lines into table rows. Lines on the same baseline (after de-skewing)
 * become cells of one row, ordered left to right.
 */
export function buildRows(lines: readonly OcrLine[], skewDegrees?: number): Row[] {
  const withFrame = lines.filter((l) => l.frame && l.text.trim());
  if (withFrame.length < Math.max(1, lines.length * 0.6)) {
    // No usable geometry: every text line is a row.
    return lines
      .flatMap((l) => l.text.split(/\r?\n/))
      .map((t) => t.trim())
      .filter(Boolean)
      .map((text, i) => ({
        yc: i,
        height: 1,
        cells: [{ text, x: 0, width: 1, confidence: null }],
        frame: null,
      }));
  }

  const angles = withFrame.map((l) => l.angle ?? 0).filter((a) => Number.isFinite(a));
  const skew = ((skewDegrees ?? median(angles)) * Math.PI) / 180;
  const cos = Math.cos(-skew);
  const sin = Math.sin(-skew);

  const items = withFrame.map((l) => {
    const f = l.frame as OcrFrame;
    const cx = f.x + f.width / 2;
    const cy = f.y + f.height / 2;
    // Rotate the centre back by the skew so rows become horizontal.
    const ry = Math.abs(skew) > 0.012 ? cx * sin + cy * cos : cy;
    const rx = Math.abs(skew) > 0.012 ? cx * cos - cy * sin : cx;
    return { line: l, frame: f, yc: ry, xc: rx, h: f.height };
  });

  const h = median(items.map((i) => i.h)) || 1;
  items.sort((a, b) => a.yc - b.yc);

  const rows: (Row & { spans: [number, number][] })[] = [];
  for (const it of items) {
    const left = it.xc - it.frame.width / 2;
    const right = it.xc + it.frame.width / 2;
    let best: (typeof rows)[number] | null = null;
    let bestDist = Infinity;
    for (const r of rows) {
      const dist = Math.abs(r.yc - it.yc);
      if (dist > 0.6 * h) continue;
      const overlaps = r.spans.some(([a, b]) => Math.min(b, right) - Math.max(a, left) > 0.3 * Math.min(b - a, right - left));
      if (overlaps) continue;
      if (dist < bestDist) {
        best = r;
        bestDist = dist;
      }
    }
    const cell: Cell = { text: it.line.text.trim(), x: left, width: right - left, confidence: it.line.confidence ?? null };
    if (best) {
      best.cells.push(cell);
      best.spans.push([left, right]);
      best.yc = (best.yc * (best.cells.length - 1) + it.yc) / best.cells.length;
      best.frame = unionFrame(best.frame, it.frame);
    } else {
      rows.push({ yc: it.yc, height: it.h, cells: [cell], frame: it.frame, spans: [[left, right]] });
    }
  }
  for (const r of rows) r.cells.sort((a, b) => a.x - b.x);
  rows.sort((a, b) => a.yc - b.yc);
  return rows.map(({ spans: _spans, ...r }) => r);
}

const rowText = (r: Row): string => r.cells.map((c) => c.text).join('  ');

// ------------------------------------------------------------------ numbers

interface NumberToken {
  value: number;
  unit: 'g' | 'mg' | 'mcg' | 'kj' | 'kcal' | 'ml' | '%' | null;
  lessThan: boolean;
  raw: string;
  /** Approximate x position (image px) when the row has geometry. */
  x: number | null;
}

const NUMBER_RE =
  /(<|&lt;|≤|inf\.?\s*a|meno di|less than)?\s*(\d{1,5}(?:[.,]\d{3})*(?:[.,]\d+)?|\d+)\s*(kj|kcal|cal|mg|mcg|µg|ug|g|ml|%)?(?![a-z])/gi;

function parseNumber(raw: string): number | null {
  let s = raw.replace(/\s/g, '');
  // "1.046" (thousands) vs "1,5" / "1.5" (decimals)
  if (/^\d{1,3}([.,]\d{3})+$/.test(s) && !/^0[.,]/.test(s)) {
    s = s.replace(/[.,]/g, '');
  } else {
    s = s.replace(',', '.');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** "8,1 9" / "17 9": a lone 9 after a quantity at the end of a cell is the unit g misread. */
export function repairUnitNoise(cell: string): string {
  return cell.replace(/^(\s*[<≤]?\s*\d+(?:[.,]\d+)?)\s+9\s*$/, '$1 g');
}

function tokenize(text: string, cellX: number | null, cellWidth: number | null): NumberToken[] {
  const repaired = repairUnitNoise(repairNumericNoise(text));
  const tokens: NumberToken[] = [];
  NUMBER_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = NUMBER_RE.exec(repaired))) {
    const value = parseNumber(m[2]);
    if (value == null) continue;
    let unit = (m[3] ?? '').toLowerCase() as NumberToken['unit'] | '' | 'cal' | 'µg' | 'ug';
    if (unit === 'cal') unit = 'kcal';
    if (unit === 'µg' || unit === 'ug') unit = 'mcg';
    const pos = m.index + m[0].length / 2;
    tokens.push({
      value,
      unit: (unit || null) as NumberToken['unit'],
      lessThan: Boolean(m[1]),
      raw: m[0].trim(),
      x: cellX != null && cellWidth != null ? cellX + (cellWidth * pos) / Math.max(1, repaired.length) : null,
    });
  }
  return tokens;
}

/** Strips numbers and units from a row to keep only its label. */
function labelPart(text: string): string {
  return text
    .replace(/[<≤]?\s*\d[\d.,]*\s*(kj|kcal|mg|mcg|µg|g|ml|%)?/gi, ' ')
    .replace(/[|/*:()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// ------------------------------------------------------------------ columns

const QTY_RE = /(\d+(?:[.,]\d+)?)\s*(g|ml)\b/i;

function classifyHeader(text: string): Omit<LabelColumn, 'index' | 'xCenter'> | null {
  const n = norm(text);
  if (/%|\bar\b|\bri\b|\bgda\b|\bvnr\b|\bdri\b|assunzioni di riferimento|reference intake|\*\s*$/.test(n) && !/100\s*(g|ml)/.test(n)) {
    return null;
  }
  const qty = QTY_RE.exec(text);
  const quantity = qty ? parseNumber(qty[1]) : null;
  const quantityUnit = qty ? (qty[2].toLowerCase() as 'g' | 'ml') : null;
  if (/100\s*ml/.test(n)) return { basis: 'per100ml', quantity: 100, quantityUnit: 'ml', header: text };
  if (/100\s*g\b|100g/.test(n)) return { basis: 'per100g', quantity: 100, quantityUnit: 'g', header: text };
  if (/confez|package|pack\b|packung|emballage|envase|sacchetto|vaschetta|bottiglia|lattina/.test(n)) {
    return { basis: 'package', quantity, quantityUnit, header: text };
  }
  const explicit = /porzion|portion|serving|\bdose\b|\brazione\b|\bper \d|\bpro \d/.test(n);
  const unitWord = /biscott|\bfett[ae]\b|pezz|tazz|bicchier|barrett|cucchia|vasett|\bpiece|\bslice|\bcup\b/.test(n);
  if (explicit || (unitWord && /\d/.test(n)) || (/^\s*\(?\d+(?:[.,]\d+)?\s*(g|ml)\)?\s*$/.test(n))) {
    return { basis: 'serving', quantity, quantityUnit, header: text };
  }
  return null;
}

const PERCENT_HEADER_RE = /%|\bar\b|\bri\b|\bgda\b|\bvnr\b|\bdri\b/;

interface DetectedColumns {
  columns: LabelColumn[];
  /** Header x centres of the value columns, when each column has its own cell. */
  valueX: number[];
  /** Header x centres of %RI / %AR columns. */
  percentX: number[];
}

function detectColumns(headerRows: Row[], firstNutrientRow: Row | null): DetectedColumns {
  const found: (LabelColumn & { cellKey: string })[] = [];
  const percentX: number[] = [];
  const consider = (cellText: string, xCenter: number | null, cellKey: string) => {
    const whole = norm(cellText);
    if (xCenter != null && PERCENT_HEADER_RE.test(whole) && !/100\s*(g|ml)|porzion|portion|serving/.test(whole)) percentX.push(xCenter);
    // A header cell may hold several columns: "per 100 g  per porzione (30 g)  %AR*"
    const parts = cellText
      .split(/\s{2,}|\||(?=\bper\b)|(?=\bpro\b)|(?=\bpour\b)|(?=%)/i)
      .map((p) => p.trim())
      .filter(Boolean);
    for (const part of parts.length ? parts : [cellText]) {
      const c = classifyHeader(part);
      if (c && !found.some((f) => f.basis === c.basis && f.quantity === c.quantity)) {
        found.push({ ...c, index: found.length, xCenter, cellKey });
      }
    }
  };
  headerRows.forEach((row, ri) =>
    row.cells.forEach((cell, ci) => consider(cell.text, row.frame ? cell.x + cell.width / 2 : null, `${ri}:${ci}`)),
  );
  // Some labels print "Energia per 100 g" on the first data row itself.
  if (found.length === 0 && firstNutrientRow) {
    for (const cell of firstNutrientRow.cells) {
      const c = classifyHeader(cell.text);
      if (c && (c.basis === 'per100g' || c.basis === 'per100ml')) found.push({ ...c, index: 0, xCenter: null, cellKey: 'row' });
    }
  }
  // Positions are trustworthy only when every column has its own cell.
  const distinctCells = new Set(found.map((f) => f.cellKey)).size === found.length;
  const located = distinctCells && found.length > 0 && found.every((f) => f.xCenter != null);
  const geometric = located && found.length > 1;
  if (geometric) found.sort((a, b) => (a.xCenter as number) - (b.xCenter as number));
  return {
    columns: found.map(({ cellKey: _k, ...c }, i) => ({ ...c, index: i, xCenter: geometric ? c.xCenter : null })),
    valueX: located ? found.map((f) => f.xCenter as number) : [],
    percentX,
  };
}

// ------------------------------------------------------------------ main parse

const CORE: NutrientKey[] = ['energyKcal', 'fat', 'saturatedFat', 'carbs', 'sugars', 'protein', 'salt'];

function extractIngredients(text: string): string | null {
  const m = /(ingredienti|ingredients|zutaten|ingredientes)\s*[:.]\s*([\s\S]+?)(?=\n\s*(allergen|puo contenere|può contenere|may contain|valori nutrizionali|nutrition|dichiarazione|conservare|da consumarsi|prodotto|confezionato|peso netto|\d+\s*g\s*e?\b)|$)/i.exec(
    text,
  );
  if (!m) return null;
  const body = m[2].replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim();
  return body.length >= 8 ? body : null;
}

function extractServing(text: string): ParsedLabel['servingSize'] {
  const n = norm(text);
  const patterns = [
    /porzione\s*(?:da|di|=|:)?\s*(\d+(?:[.,]\d+)?)\s*(g|ml)/,
    /per\s+porzione\s*\(?\s*(\d+(?:[.,]\d+)?)\s*(g|ml)/,
    /serving size\s*:?\s*(?:[\w\s]*\()?\s*(\d+(?:[.,]\d+)?)\s*(g|ml)/,
    /per\s+(?:serving|portion)\s*\(?\s*(\d+(?:[.,]\d+)?)\s*(g|ml)/,
    /1\s*(?:porzione|portion|serving)\s*=\s*(\d+(?:[.,]\d+)?)\s*(g|ml)/,
    /per\s+\d+\s+[a-z]+\s*\(\s*(\d+(?:[.,]\d+)?)\s*(g|ml)\s*\)/,
  ];
  for (const re of patterns) {
    const m = re.exec(n);
    if (m) {
      const amount = parseNumber(m[1]);
      if (amount && amount > 0 && amount < 5000) return { amount, unit: m[2] as 'g' | 'ml', label: m[0].trim() };
    }
  }
  return null;
}

function extractPackage(text: string): ParsedLabel['packageSize'] {
  const n = norm(text);
  const m = /(peso netto|contenuto netto|netto|net weight|net wt|poids net|nettogewicht|℮)\s*:?\s*(\d+(?:[.,]\d+)?)\s*(kg|g|l|cl|ml)\b/.exec(n);
  if (!m) return null;
  let amount = parseNumber(m[2]);
  if (amount == null) return null;
  let unit = m[3];
  if (unit === 'kg') {
    amount *= 1000;
    unit = 'g';
  } else if (unit === 'l') {
    amount *= 1000;
    unit = 'ml';
  } else if (unit === 'cl') {
    amount *= 10;
    unit = 'ml';
  }
  return amount > 0 ? { amount, unit: unit as 'g' | 'ml' } : null;
}

interface RowAnalysis {
  row: Row;
  text: string;
  nutrient: NutrientKey | 'ignore' | null;
  tokens: NumberToken[];
  isHeader: boolean;
}

function analyze(row: Row): RowAnalysis {
  const text = rowText(row);
  const tokens = row.cells.flatMap((c) => tokenize(c.text, row.frame ? c.x : null, row.frame ? c.width : null));
  const label = labelPart(text);
  const nutrient = label.length >= 2 ? matchNutrient(label) : /k(j|cal)/i.test(text) ? 'energyKcal' : null;
  return { row, text, nutrient, tokens, isHeader: HEADER_RE.test(norm(text)) };
}

/**
 * Parses an OCR document. Recognisers disagree on the sign of the reported line angle,
 * so rows are rebuilt with the reported skew, its opposite and none, and the reading
 * that finds the most nutrients wins.
 */
export function parseNutritionLabel(doc: Pick<OcrDocument, 'text' | 'lines'>): ParsedLabel {
  const lines: OcrLine[] = doc.lines.length ? [...doc.lines] : doc.text.split(/\r?\n/).map((text) => ({ text }));
  const estimate = estimateSkew(lines);
  // Recognisers report 0° for short lines and disagree on the sign convention: try the
  // estimate, its opposite and a few nearby angles, keep the reading with most nutrients.
  const candidates = [...new Set([estimate, -estimate, 0, estimate - 1, estimate + 1, -estimate - 1, -estimate + 1].map((a) => Math.round(a * 10) / 10))];
  const rank = (p: ParsedLabel) => p.score * 100 + p.rows.reduce((acc, r) => acc + r.cells.filter(Boolean).length, 0);
  let best: ParsedLabel | null = null;
  for (const skew of lines.some((l) => l.frame) ? candidates : [0]) {
    const parsed = parseRows(buildRows(lines, skew), doc);
    if (!best || rank(parsed) > rank(best)) best = parsed;
  }
  return best as ParsedLabel;
}

/** Median angle of the long lines only: single words and numbers often report 0°. */
export function estimateSkew(lines: readonly OcrLine[]): number {
  const long = lines.filter((l) => l.frame && l.frame.width >= 4 * l.frame.height && Number.isFinite(l.angle ?? NaN) && l.angle !== 0);
  if (long.length === 0) return 0;
  return median(long.map((l) => l.angle as number));
}

function parseRows(rows: Row[], doc: Pick<OcrDocument, 'text' | 'lines'>): ParsedLabel {
  const analyzed = rows.map(analyze);

  // ---- table region
  const nutrientIdx = analyzed
    .map((a, i) => (a.nutrient && a.nutrient !== 'ignore' && a.tokens.some((t) => t.unit !== '%') ? i : -1))
    .filter((i) => i >= 0);
  const firstIdx = nutrientIdx[0] ?? -1;
  const lastIdx = nutrientIdx[nutrientIdx.length - 1] ?? -1;
  let headerStart = firstIdx;
  for (let i = firstIdx - 1; i >= 0 && i >= firstIdx - 4; i--) {
    const a = analyzed[i];
    if (!(a.isHeader || classifyHeader(a.text))) break;
    headerStart = i;
  }
  const headerRows = firstIdx >= 0 ? analyzed.slice(Math.max(0, headerStart), firstIdx + 1).map((a) => a.row) : [];
  const detected = detectColumns(headerRows, firstIdx >= 0 ? analyzed[firstIdx].row : null);
  let columns = detected.columns;
  const geometricHeader = columns.length > 1 && columns.every((c) => c.xCenter != null);

  // %RI values are not nutrient amounts. When the crop clips the "%" sign they arrive as bare
  // numbers: drop unit-less numbers that sit closer to a %RI header than to a value header.
  const nearest = (xs: number[], x: number) => Math.min(...xs.map((v) => Math.abs(v - x)));
  const isValue = (t: NumberToken): boolean => {
    if (t.unit === '%') return false;
    if (t.unit != null || t.x == null || detected.percentX.length === 0 || detected.valueX.length === 0) return true;
    return nearest(detected.valueX, t.x) <= nearest(detected.percentX, t.x);
  };

  // ---- values per nutrient row (tokens kept raw until columns are known)
  interface RawRow {
    nutrient: NutrientKey;
    label: string;
    tokens: NumberToken[];
    confidence: number | null;
  }
  const rawRows: RawRow[] = [];
  const energyRows: { tokens: NumberToken[]; label: string; confidence: number | null }[] = [];

  const confidenceOf = (row: Row): number | null => {
    const values = row.cells.map((c) => c.confidence).filter((v): v is number => typeof v === 'number');
    return values.length ? values.reduce((x, y) => x + y, 0) / values.length : null;
  };

  if (firstIdx >= 0) {
    for (let i = firstIdx; i <= lastIdx + 1 && i < analyzed.length; i++) {
      const a = analyzed[i];
      const values = a.tokens.filter(isValue);
      if (a.nutrient === 'energyKcal') {
        energyRows.push({ tokens: values, label: labelPart(a.text), confidence: confidenceOf(a.row) });
        // kcal printed on the following unlabeled line: "1046 kJ" / "250 kcal"
        const next = analyzed[i + 1];
        if (next && !next.nutrient && next.tokens.some((t) => t.unit === 'kcal' || t.unit === 'kj')) {
          energyRows.push({ tokens: next.tokens.filter(isValue), label: '', confidence: confidenceOf(next.row) });
          i++;
        }
        continue;
      }
      if (!a.nutrient || a.nutrient === 'ignore' || values.length === 0) continue;
      if (rawRows.some((r) => r.nutrient === a.nutrient)) continue; // first occurrence wins
      rawRows.push({ nutrient: a.nutrient, label: labelPart(a.text), tokens: values, confidence: confidenceOf(a.row) });
    }
  }

  const energyPairs = pairEnergy(
    energyRows.flatMap((r) => r.tokens),
    energyRows.map((r) => r.label).join(' '),
  );
  const maxValues = Math.max(energyPairs.length, ...rawRows.map((r) => r.tokens.length), 0);

  // ---- columns fallback: EU labels must declare per 100 g / 100 ml, and they print it first.
  const textNorm = norm(doc.text);
  const mlBasis = /100\s*ml/.test(textNorm) && !/100\s*g\b/.test(textNorm);
  if (columns.length === 0) {
    columns = [
      {
        index: 0,
        basis: mlBasis ? 'per100ml' : 'per100g',
        quantity: 100,
        quantityUnit: mlBasis ? 'ml' : 'g',
        header: null,
        xCenter: null,
      },
    ];
  }
  // Extra values become "column N" only when columns are matched by order: with header
  // positions they are stray numbers (a clipped %RI, a footnote) and would break alignment.
  while (!geometricHeader && columns.length < maxValues) {
    columns.push({ index: columns.length, basis: 'unknown', quantity: null, quantityUnit: null, header: null, xCenter: null });
  }

  // ---- align tokens to columns: by position when the header has geometry, by order otherwise
  const geometric = columns.length > 1 && columns.every((c) => c.xCenter != null);
  const align = <T,>(tokens: NumberToken[], map: (t: NumberToken) => T): (T | null)[] => {
    const out: (T | null)[] = columns.map(() => null);
    if (geometric && tokens.every((t) => t.x != null)) {
      for (const t of tokens) {
        let best = 0;
        let dist = Infinity;
        columns.forEach((c, i) => {
          const d = Math.abs((c.xCenter as number) - (t.x as number));
          if (d < dist) {
            dist = d;
            best = i;
          }
        });
        if (out[best] == null) out[best] = map(t);
      }
    } else {
      tokens.slice(0, columns.length).forEach((t, i) => (out[i] = map(t)));
    }
    return out;
  };

  const rowsOut: ParsedNutrientRow[] = rawRows.map((r) => ({
    nutrient: r.nutrient,
    label: r.label,
    cells: align(r.tokens, (t) => toCell(r.nutrient, t)),
    confidence: r.confidence,
  }));

  if (energyPairs.length) {
    const conf = energyRows[0]?.confidence ?? null;
    const kcalCells = columns.map((_, i) =>
      energyPairs[i]?.kcal != null ? cellOf(energyPairs[i].kcal as number, energyPairs[i].rawKcal) : null,
    );
    const kjCells = columns.map((_, i) =>
      energyPairs[i]?.kj != null ? cellOf(energyPairs[i].kj as number, energyPairs[i].rawKj) : null,
    );
    if (kcalCells.some(Boolean)) rowsOut.unshift({ nutrient: 'energyKcal', label: 'Energia', cells: kcalCells, confidence: conf });
    if (kjCells.some(Boolean)) rowsOut.unshift({ nutrient: 'energyKj', label: 'Energia', cells: kjCells, confidence: conf });
  }

  // ---- serving size into serving columns
  const servingSize = extractServing(doc.text);
  for (const c of columns) {
    if (c.basis === 'serving' && c.quantity == null && servingSize) {
      c.quantity = servingSize.amount;
      c.quantityUnit = servingSize.unit;
    }
  }
  const basisUnit: 'g' | 'ml' = columns.some((c) => c.basis === 'per100ml') ? 'ml' : mlBasis ? 'ml' : 'g';

  const defaultColumn = Math.max(
    0,
    columns.findIndex((c) => c.basis === 'per100g' || c.basis === 'per100ml'),
  );
  const found = new Set(rowsOut.filter((r) => r.cells[defaultColumn]).map((r) => r.nutrient));
  const score = CORE.filter((k) => found.has(k)).length / CORE.length;

  let region: OcrFrame | null = null;
  if (firstIdx >= 0) {
    for (let i = Math.max(0, headerStart); i <= lastIdx; i++) region = unionFrame(region, analyzed[i].row.frame);
  }

  return {
    columns,
    rows: rowsOut,
    basisUnit,
    servingSize,
    packageSize: extractPackage(doc.text),
    region,
    score: roundTo(score, 2),
    defaultColumn,
    ingredientsText: extractIngredients(doc.text),
    rawText: doc.text,
  };
}

function cellOf(value: number, raw: string): ParsedCell {
  return { value, lessThan: null, raw };
}

function toCell(nutrient: NutrientKey, t: NumberToken): ParsedCell {
  let value = t.value;
  // Store sodium and cholesterol in mg, everything else in g.
  if (nutrient === 'sodium' || nutrient === 'cholesterol') {
    if (t.unit === 'g') value = value * 1000;
    else if (t.unit === 'mcg') value = value / 1000;
  } else if (t.unit === 'mg') {
    value = value / 1000;
  } else if (t.unit === 'mcg') {
    value = value / 1_000_000;
  }
  if (t.lessThan) return { value: 0, lessThan: roundTo(value, 4), raw: t.raw };
  return { value: roundTo(value, 4), lessThan: null, raw: t.raw };
}

interface EnergyPair {
  kj: number | null;
  kcal: number | null;
  rawKj: string;
  rawKcal: string;
}

/**
 * Energy cells come as "1046 kJ / 250 kcal" per column, sometimes split over two rows
 * or with a missing unit. Numbers are paired per column; a number without a unit is
 * classified by its ratio to its neighbour (kJ ~ 4.18 x kcal).
 */
export function pairEnergy(tokens: NumberToken[], labelHint: string): EnergyPair[] {
  const hint = norm(labelHint);
  const kjOnly = /\bkj\b/.test(hint) && !/kcal/.test(hint);
  const kcalOnly = /kcal/.test(hint) && !/\bkj\b/.test(hint);
  const typed = tokens.map((t) => ({ ...t, unit: t.unit === 'kj' || t.unit === 'kcal' ? t.unit : kjOnly ? 'kj' : kcalOnly ? 'kcal' : null }));

  // Infer missing units from neighbours.
  for (let i = 0; i < typed.length; i++) {
    if (typed[i].unit) continue;
    const prev = typed[i - 1];
    const next = typed[i + 1];
    if (prev?.unit === 'kj' && Math.abs(prev.value / typed[i].value - 4.184) < 0.6) typed[i].unit = 'kcal';
    else if (next?.unit === 'kcal' && Math.abs(typed[i].value / next.value - 4.184) < 0.6) typed[i].unit = 'kj';
    else if (next && !next.unit && Math.abs(typed[i].value / next.value - 4.184) < 0.6) {
      typed[i].unit = 'kj';
      next.unit = 'kcal';
    }
  }

  const kj = typed.filter((t) => t.unit === 'kj');
  const kcal = typed.filter((t) => t.unit === 'kcal');
  const n = Math.max(kj.length, kcal.length);
  const pairs: EnergyPair[] = [];
  for (let i = 0; i < n; i++) {
    pairs.push({
      kj: kj[i]?.value ?? null,
      kcal: kcal[i]?.value ?? null,
      rawKj: kj[i]?.raw ?? '',
      rawKcal: kcal[i]?.raw ?? '',
    });
  }
  return pairs;
}

/**
 * Per-100 values from one column of the parsed label. Values read from a per-100
 * column keep the 'label' source; values converted from a serving or package column
 * are 'calculated' from what the label says.
 */
export function extractColumn(label: ParsedLabel, columnIndex: number, quantityOverride?: number | null): LabelExtraction | null {
  const column = label.columns[columnIndex];
  if (!column) return null;
  const raw: NutrientValues = {};
  const bounded: NutrientKey[] = [];
  for (const r of label.rows) {
    const cell = r.cells[columnIndex];
    if (!cell) continue;
    raw[r.nutrient] = cell.value;
    if (cell.lessThan != null) bounded.push(r.nutrient);
  }

  let per100: NutrientValues = raw;
  let source: 'label' | 'calculated' = 'label';
  if (column.basis === 'serving' || column.basis === 'package' || column.basis === 'unknown') {
    const qty = quantityOverride ?? column.quantity;
    if (!qty || qty <= 0) return null;
    per100 = toPer100(raw, qty);
    source = 'calculated';
  }
  const sources: ValueSources = {};
  for (const key of Object.keys(per100) as NutrientKey[]) {
    if (per100[key] != null) sources[key] = source;
  }
  const completed = completeNutrients(per100, sources);
  const basis = column.basis === 'per100ml' || (column.quantityUnit ?? label.basisUnit) === 'ml' ? '100ml' : '100g';
  return {
    per100: completed.values,
    sources: completed.sources,
    basis,
    issues: validatePer100(completed.values),
    boundedFields: bounded,
  };
}

/** Converts a full OCR document into lines for the parser (flattened helper for providers). */
export function linesFromText(text: string): OcrLine[] {
  return text
    .split(/\r?\n/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => ({ text: t }));
}
