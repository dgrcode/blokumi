import type { NutritionTargets } from '@workspace/shared/types/nutrition';
import { calorieSummary, macroColumns, weekSummary } from '../analytics-model';

const targets: NutritionTargets = {
  calories: 2181,
  protein: 210,
  carbohydrate: 234,
  fat: 45,
};

const totals = {
  caloriesKcal: 1163,
  proteinGrams: 105,
  carbohydrateGrams: 140,
  fatGrams: 22,
};

describe('analytics model', () => {
  it('marks the calories eaten beyond the target', () => {
    const summary = calorieSummary(totals, targets);
    expect(summary.target).toBe(2181);
    expect(summary.bar.over).toBeUndefined();
    const over = calorieSummary({ ...totals, caloriesKcal: 2300 }, targets);
    expect(over.bar.over).toBeCloseTo(119 / 2300);
  });

  it('fills the calorie bar by the share of the target eaten', () => {
    const { fill, remainingFill } = calorieSummary(totals, targets).bar;
    expect(fill).toBeCloseTo(1163 / 2181);
    expect(remainingFill).toBeCloseTo(1 - fill);
  });

  it('locates the remaining or extra calories without macro data', () => {
    const summary = (caloriesKcal: number) =>
      calorieSummary(
        {
          caloriesKcal,
          proteinGrams: 0,
          carbohydrateGrams: 0,
          fatGrams: 0,
        },
        { ...targets, calories: 2000 }
      );

    expect(summary(1500).bar.fill).toBe(0.75);
    expect(summary(1500).bar.remainingFill).toBe(0.25);
    expect(summary(1999).bar.over).toBeUndefined();
    expect(summary(2000).bar.remainingFill).toBe(0);
    expect(summary(2000).bar.over).toBe(0);
    expect(summary(2500).bar.fill).toBe(1);
    expect(summary(2500).bar.over).toBe(0.2);
    expect(summary(2500).bar.remainingFill).toBe(0);
  });

  it('draws block dots against the target', () => {
    const [protein, carbs, fat] = macroColumns(totals, targets, 2);
    expect(protein!.dots).toHaveLength(30);
    expect(protein!.dots.filter(dot => dot === 'full')).toHaveLength(15);
    expect(carbs!.dots).toHaveLength(26);
    expect(fat!.dots.filter(dot => dot === 'half')).toHaveLength(1);
    expect(protein!.amount).toBe('15');
    expect(protein!.accessibilityLabel).toBe('Protein: 15 of 30 blocks, 105 g');
    expect(protein!.caption).toBe('105 g');
  });

  it('summarises the week before today', () => {
    const summary = weekSummary(
      {
        days: [
          '2026-09-11',
          '2026-09-12',
          '2026-09-13',
          '2026-09-14',
          '2026-09-15',
          '2026-09-16',
          '2026-09-17',
        ].map(localDate => ({
          localDate,
          ...totals,
          caloriesKcal: 2250,
        })),
      },
      targets
    );
    expect(summary.tabs.map(tab => tab.label)).toEqual([
      'Calories',
      'Protein',
      'Carbs',
      'Fat',
    ]);
    const [calories, protein] = summary.tabs;
    expect(calories!.rows.map(row => row.localDate)).toEqual([
      '2026-09-17',
      '2026-09-16',
      '2026-09-15',
      '2026-09-14',
      '2026-09-13',
      '2026-09-12',
      '2026-09-11',
    ]);
    expect(calories!.rows[6]).toMatchObject({
      day: 'Fr',
      dayLabel: 'Friday 11 Sept',
      valueText: '2,250',
    });
    expect(calories!.average).toBe(2250);
    expect(calories!.targetFraction).toBeCloseTo(2181 / 2250);
    expect(calories!.rows[0]!.fill).toBe(1);
    expect(protein!.unit).toBe('g');
    expect(protein!.target).toBe(210);
    expect(protein!.targetFraction).toBe(1);
    expect(protein!.rows[0]!.valueText).toBe('105');
    expect(summary.loggedDays).toBe(7);
  });

  it('leaves days without entries out of the average and the chart', () => {
    const days = ['2026-09-11', '2026-09-12', '2026-09-13'].map(
      (localDate, index) => ({
        localDate,
        ...totals,
        caloriesKcal: index === 0 ? 0 : 2000 + index * 100,
      })
    );
    const summary = weekSummary({ days }, targets);
    const [calories] = summary.tabs;
    expect(summary.loggedDays).toBe(2);
    expect(calories!.average).toBe(2150);
    expect(calories!.rows.map(row => row.value)).toEqual([2200, 2100, null]);
    expect(calories!.rows[2]).toMatchObject({
      value: null,
      valueText: '—',
      fill: 0,
    });
  });

  it('has no average when nothing was logged all week', () => {
    const summary = weekSummary(
      {
        days: [{ localDate: '2026-09-11', ...totals, caloriesKcal: 0 }],
      },
      targets
    );
    expect(summary.loggedDays).toBe(0);
    expect(summary.tabs.every(tab => tab.average === null)).toBe(true);
  });
});
