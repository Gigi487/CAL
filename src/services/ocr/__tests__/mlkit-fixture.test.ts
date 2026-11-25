import { estimateSkew, extractColumn, parseNutritionLabel, repairUnitNoise } from '../label-parser';
import fixture from './fixtures/mlkit-biscotti.json';

/**
 * Regression test on real Google ML Kit output (emulator, photo of an EU label rotated
 * ~2°). ML Kit reports 0° for short lines, reads the unit "g" as "9" ("8,1 9"), splits
 * the energy cell over two lines above its label and merges "%AR" into a header line.
 */
describe('label parser on real ML Kit output', () => {
  const doc = { text: fixture.lines.map((l) => l.text).join('\n'), lines: fixture.lines };

  it('estimates the skew from long lines only', () => {
    expect(estimateSkew(fixture.lines)).toBeLessThan(-1.2);
    expect(estimateSkew(fixture.lines)).toBeGreaterThan(-2.5);
  });

  it('repairs "g" read as "9" only at the end of a quantity', () => {
    expect(repairUnitNoise('8,1 9')).toBe('8,1 g');
    expect(repairUnitNoise('17 9')).toBe('17 g');
    expect(repairUnitNoise('19 g')).toBe('19 g');
    expect(repairUnitNoise('Proteine 9')).toBe('Proteine 9');
  });

  it('reads both columns of every nutrient row', () => {
    const parsed = parseNutritionLabel(doc);
    expect(parsed.columns.map((c) => c.basis)).toEqual(['per100g', 'serving']);
    expect(parsed.columns[1].quantity).toBe(30);
    expect(parsed.score).toBe(1);
    const per100 = extractColumn(parsed, 0)!.per100;
    expect(per100).toMatchObject({ energyKj: 1960, energyKcal: 467, fat: 17, saturatedFat: 8.1, carbs: 69, sugars: 24, fiber: 3.5, protein: 6.6, salt: 0.58 });
    const serving = Object.fromEntries(parsed.rows.map((r) => [r.nutrient, r.cells[1]?.value ?? null]));
    expect(serving).toMatchObject({ energyKcal: 140, fat: 5.1, saturatedFat: 2.4, carbs: 21, sugars: 7.2, fiber: 1.1, protein: 2 });
  });
});
