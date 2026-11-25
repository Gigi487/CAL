import { extractColumn, pairEnergy, parseNutritionLabel, repairNumericNoise } from '../label-parser';
import type { OcrLine } from '../types';

const doc = (text: string, lines: OcrLine[] = []) => ({ text, lines });

/** Builds OCR lines with geometry: each cell is [text, x, width]. */
function table(rows: [string, number, number][][], options: { rowHeight?: number; skewPx?: number } = {}): OcrLine[] {
  const h = options.rowHeight ?? 30;
  const lines: OcrLine[] = [];
  rows.forEach((cells, r) => {
    cells.forEach(([text, x, width]) => {
      const skewY = ((options.skewPx ?? 0) * x) / 1000;
      lines.push({ text, frame: { x, y: 100 + r * (h + 12) + skewY, width, height: h }, angle: 0, confidence: 0.92 });
    });
  });
  return lines;
}

describe('repairNumericNoise', () => {
  it('fixes letter/digit confusions inside numbers only', () => {
    expect(repairNumericNoise('Grassi 1O,5 g')).toBe('Grassi 10,5 g');
    expect(repairNumericNoise('Sale O,58 g')).toBe('Sale 0,58 g');
    expect(repairNumericNoise('Proteine 1l g')).toBe('Proteine 1l g');
    expect(repairNumericNoise('Carboidrati 6S,2 g')).toBe('Carboidrati 6S,2 g');
    expect(repairNumericNoise('valore 1S2')).toBe('valore 152');
  });
});

describe('parseNutritionLabel: plain text', () => {
  const text = [
    'BISCOTTI FROLLINI',
    'Ingredienti: farina di FRUMENTO, zucchero, burro (LATTE), uova, sale.',
    'Valori nutrizionali medi per 100 g',
    'Energia 1960 kJ / 467 kcal',
    'Grassi 17 g',
    'di cui acidi grassi saturi 8,1 g',
    'di cui monoinsaturi 5,2 g',
    'Carboidrati 69 g',
    'di cui zuccheri 24 g',
    'Fibre 3,5 g',
    'Proteine 6,6 g',
    'Sale 0,58 g',
    'Peso netto 350 g',
  ].join('\n');

  const parsed = parseNutritionLabel(doc(text));

  it('finds a single per 100 g column', () => {
    expect(parsed.columns).toHaveLength(1);
    expect(parsed.columns[0].basis).toBe('per100g');
    expect(parsed.score).toBe(1);
  });

  it('reads every core nutrient, ignoring monounsaturated fat', () => {
    const ex = extractColumn(parsed, 0)!;
    expect(ex.per100).toMatchObject({
      energyKj: 1960,
      energyKcal: 467,
      fat: 17,
      saturatedFat: 8.1,
      carbs: 69,
      sugars: 24,
      fiber: 3.5,
      protein: 6.6,
      salt: 0.58,
    });
    expect(ex.sources.fat).toBe('label');
    expect(ex.sources.sodium).toBe('calculated');
    expect(ex.per100.sodium).toBe(232);
    expect(ex.issues).toEqual([]);
    expect(ex.basis).toBe('100g');
  });

  it('extracts ingredients and package size outside the table', () => {
    expect(parsed.ingredientsText).toContain('farina di FRUMENTO');
    expect(parsed.packageSize).toEqual({ amount: 350, unit: 'g' });
  });
});

describe('parseNutritionLabel: geometry, two columns and %RI', () => {
  const lines = table([
    [['Dichiarazione nutrizionale', 40, 300]],
    [['Valori medi', 40, 150], ['per 100 g', 380, 110], ['per porzione (30 g)', 540, 190], ['%AR*', 780, 70]],
    [['Energia', 40, 110], ['1960 kJ', 380, 100], ['588 kJ', 560, 90], ['7%', 790, 40]],
    [['467 kcal', 380, 100], ['140 kcal', 560, 90]],
    [['Grassi', 40, 90], ['17 g', 395, 60], ['5,1 g', 570, 60], ['7%', 790, 40]],
    [['di cui acidi grassi saturi', 60, 300], ['8,1 g', 390, 70], ['2,4 g', 570, 60], ['12%', 785, 50]],
    [['Carboidrati', 40, 140], ['69 g', 395, 60], ['21 g', 575, 55], ['8%', 790, 40]],
    [['di cui zuccheri', 60, 180], ['24 g', 395, 60], ['7,2 g', 570, 60], ['8%', 790, 40]],
    [['Fibre', 40, 70], ['3,5 g', 390, 70], ['1,1 g', 570, 60]],
    [['Proteine', 40, 110], ['6,6 g', 390, 70], ['2,0 g', 570, 60], ['4%', 790, 40]],
    [['Sale', 40, 60], ['0,58 g', 385, 80], ['0,17 g', 565, 75], ['3%', 790, 40]],
    [['*Assunzioni di riferimento di un adulto medio (8400 kJ / 2000 kcal)', 40, 760]],
  ]);
  const parsed = parseNutritionLabel(doc(lines.map((l) => l.text).join('\n'), lines));

  it('ignores the reference-intake footnote even though it carries kJ and kcal', () => {
    expect(parsed.columns).toHaveLength(2);
    expect(parsed.rows.filter((r) => r.nutrient === 'energyKcal')).toHaveLength(1);
  });

  it('detects per 100 g and per serving columns and skips %AR', () => {
    expect(parsed.columns.map((c) => c.basis)).toEqual(['per100g', 'serving']);
    expect(parsed.columns[1].quantity).toBe(30);
    expect(parsed.defaultColumn).toBe(0);
  });

  it('pairs kJ and kcal printed on two rows', () => {
    const kcal = parsed.rows.find((r) => r.nutrient === 'energyKcal')!;
    expect(kcal.cells.map((c) => c?.value)).toEqual([467, 140]);
  });

  it('reads the serving column and converts it to per 100 g as calculated values', () => {
    const ex = extractColumn(parsed, 1)!;
    expect(ex.per100.fat).toBe(17);
    expect(ex.per100.energyKcal).toBeCloseTo(466.667, 2);
    expect(ex.sources.fat).toBe('calculated');
  });

  it('reports the table region for the crop preview', () => {
    expect(parsed.region).not.toBeNull();
    expect(parsed.region!.y).toBeLessThan(200);
  });
});

describe('parseNutritionLabel: %RI column cut off by the crop', () => {
  // The photo crop clips the "%" sign, so the reference-intake values arrive as bare numbers.
  it('does not invent a third column next to per 100 g and per serving', () => {
    const lines = table([
      [['Valori medi', 40, 150], ['per 100 g', 380, 110], ['per porzione (30 g)', 540, 190], ['%AR*', 780, 70]],
      [['Energia', 40, 110], ['1960 kJ', 380, 100], ['588 kJ', 560, 90], ['7', 790, 20]],
      [['467 kcal', 380, 100], ['140 kcal', 560, 90]],
      [['Grassi', 40, 90], ['17 g', 395, 60], ['5,1 g', 570, 60], ['7', 790, 20]],
      [['di cui acidi grassi saturi', 60, 300], ['8,1 g', 390, 70], ['2,4 g', 570, 60], ['12°', 785, 40]],
      [['Carboidrati', 40, 140], ['69 g', 395, 60], ['21 g', 575, 55], ['8', 790, 20]],
      [['di cui zuccheri', 60, 180], ['24 g', 395, 60], ['7,2 g', 570, 60], ['8', 790, 20]],
      [['Proteine', 40, 110], ['6,6 g', 390, 70], ['2,0 g', 570, 60], ['4', 790, 20]],
      [['Sale', 40, 60], ['0,58 g', 385, 80], ['0,17 g', 565, 75], ['3', 790, 20]],
    ]);
    const parsed = parseNutritionLabel(doc(lines.map((l) => l.text).join('\n'), lines));
    expect(parsed.columns.map((c) => c.basis)).toEqual(['per100g', 'serving']);
    const fat = parsed.rows.find((r) => r.nutrient === 'fat')!;
    expect(fat.cells.map((c) => c?.value)).toEqual([17, 5.1]);
    const kcal = parsed.rows.find((r) => r.nutrient === 'energyKcal')!;
    expect(kcal.cells.map((c) => c?.value)).toEqual([467, 140]);
  });

  it('drops bare numbers under the %RI header when only per 100 g is declared', () => {
    const lines = table([
      [['Valori medi', 40, 150], ['per 100 g', 380, 110], ['%AR*', 780, 70]],
      [['Energia', 40, 110], ['1960 kJ / 467 kcal', 330, 200], ['23', 790, 30]],
      [['Grassi', 40, 90], ['17 g', 395, 60], ['24', 790, 30]],
      [['di cui acidi grassi saturi', 60, 300], ['8,1 g', 390, 70], ['41', 790, 30]],
      [['Carboidrati', 40, 140], ['69 g', 395, 60], ['27', 790, 30]],
      [['di cui zuccheri', 60, 180], ['24 g', 395, 60], ['27', 790, 30]],
      [['Proteine', 40, 110], ['6,6 g', 390, 70], ['13', 790, 30]],
      [['Sale', 40, 60], ['0,58 g', 385, 80], ['10', 790, 30]],
    ]);
    const parsed = parseNutritionLabel(doc(lines.map((l) => l.text).join('\n'), lines));
    expect(parsed.columns.map((c) => c.basis)).toEqual(['per100g']);
    const ex = extractColumn(parsed, 0)!;
    expect(ex.per100.fat).toBe(17);
    expect(ex.per100.protein).toBe(6.6);
    expect(ex.per100.energyKcal).toBe(467);
  });
});

describe('parseNutritionLabel: skewed photo', () => {
  it('rebuilds rows when the label is photographed at an angle', () => {
    const lines = table(
      [
        [['Valori nutrizionali per 100 g', 40, 360]],
        [['Energia', 40, 110], ['250 kcal', 420, 110]],
        [['Grassi', 40, 90], ['10 g', 430, 60]],
        [['Carboidrati', 40, 140], ['30 g', 430, 60]],
        [['Proteine', 40, 110], ['20 g', 430, 60]],
      ],
      { skewPx: 24 },
    ).map((l) => ({ ...l, angle: 1.4 }));
    const ex = extractColumn(parseNutritionLabel(doc(lines.map((l) => l.text).join('\n'), lines)), 0)!;
    expect(ex.per100).toMatchObject({ energyKcal: 250, fat: 10, carbs: 30, protein: 20 });
  });
});

describe('parseNutritionLabel: drinks and bounds', () => {
  const text = [
    'Nutrition information / Valori nutrizionali',
    'per 100 ml   per bottiglia 500 ml',
    'Energia 180 kJ / 42 kcal   900 kJ / 210 kcal',
    'Grassi 0 g 0 g',
    'Carboidrati 10,6 g 53 g',
    'di cui zuccheri 10,6 g 53 g',
    'Proteine 0 g 0 g',
    'Sale <0,01 g <0,05 g',
  ].join('\n');
  const parsed = parseNutritionLabel(doc(text));

  it('recognises a 100 ml basis and a package column', () => {
    expect(parsed.columns.map((c) => c.basis)).toEqual(['per100ml', 'package']);
    expect(parsed.basisUnit).toBe('ml');
    const ex = extractColumn(parsed, 0)!;
    expect(ex.basis).toBe('100ml');
    expect(ex.per100).toMatchObject({ energyKcal: 42, carbs: 10.6, sugars: 10.6, salt: 0 });
    expect(ex.boundedFields).toContain('salt');
  });
});

describe('parseNutritionLabel: OCR noise and anomalies', () => {
  it('repairs O/0 confusion and flags implausible values instead of fixing them', () => {
    const text = ['Valori nutrizionali per 100 g', 'Energia 1O46 kJ 25O kcal', 'Grassi 1O g', 'Carboidrati 30 g', 'Proteine 900 g', 'Sale O,5 g'].join('\n');
    const ex = extractColumn(parseNutritionLabel(doc(text)), 0)!;
    expect(ex.per100).toMatchObject({ energyKj: 1046, energyKcal: 250, fat: 10, carbs: 30, protein: 900, salt: 0.5 });
    expect(ex.issues.some((i) => i.code === 'exceeds_100g' && i.fields.includes('protein'))).toBe(true);
  });

  it('reads sodium in grams as milligrams', () => {
    const text = ['per 100 g', 'Energy 300 kcal', 'Fat 10 g', 'Carbohydrate 40 g', 'Protein 12 g', 'Sodium 0,4 g'].join('\n');
    const ex = extractColumn(parseNutritionLabel(doc(text)), 0)!;
    expect(ex.per100.sodium).toBe(400);
    expect(ex.per100.salt).toBe(1);
    expect(ex.sources.salt).toBe('calculated');
  });

  it('returns a low score when the text is not a nutrition table', () => {
    const parsed = parseNutritionLabel(doc('Conservare in luogo fresco e asciutto.\nDa consumarsi preferibilmente entro il 12/2027'));
    expect(parsed.score).toBe(0);
  });
});

describe('pairEnergy', () => {
  it('infers missing units from the 4.184 ratio', () => {
    const pairs = pairEnergy(
      [
        { value: 1046, unit: null, lessThan: false, raw: '1046', x: null },
        { value: 250, unit: null, lessThan: false, raw: '250', x: null },
      ],
      'Energia',
    );
    expect(pairs).toEqual([{ kj: 1046, kcal: 250, rawKj: '1046', rawKcal: '250' }]);
  });
});
