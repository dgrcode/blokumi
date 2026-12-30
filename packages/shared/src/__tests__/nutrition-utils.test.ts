import { describe, expect, it } from 'vitest';
import {
  localDateRangeEnding,
  representativeMinuteOfDay,
  scaleNutritionPer100g,
  slotFromClock,
} from '../utils/nutrition';

describe('slotFromClock', () => {
  it.each([
    [{ hour: 4, minute: 59 }, 'late_evening'],
    [{ hour: 5, minute: 0 }, 'breakfast'],
    [{ hour: 10, minute: 0 }, 'mid_morning'],
    [{ hour: 12, minute: 0 }, 'lunch'],
    [{ hour: 15, minute: 0 }, 'mid_afternoon'],
    [{ hour: 18, minute: 0 }, 'dinner'],
    [{ hour: 22, minute: 0 }, 'late_evening'],
  ] as const)('maps %o to %s', (localTime, expected) => {
    expect(slotFromClock(localTime)).toBe(expected);
  });

  it('rejects impossible wall-clock times', () => {
    expect(() => slotFromClock({ hour: 24, minute: 0 })).toThrow();
  });
});

describe('localDateRangeEnding', () => {
  it('crosses month boundaries without depending on the runtime timezone', () => {
    expect(localDateRangeEnding('2026-03-02', 4)).toEqual([
      '2026-02-27',
      '2026-02-28',
      '2026-03-01',
      '2026-03-02',
    ]);
  });
});

describe('scaleNutritionPer100g', () => {
  it('scales all four nutrition measures to a gram amount', () => {
    const result = scaleNutritionPer100g(
      {
        caloriesKcal: 255,
        proteinGrams: 9,
        carbohydrateGrams: 48,
        fatGrams: 1.6,
      },
      60
    );
    expect(result.caloriesKcal).toBeCloseTo(153);
    expect(result.proteinGrams).toBeCloseTo(5.4);
    expect(result.carbohydrateGrams).toBeCloseTo(28.8);
    expect(result.fatGrams).toBeCloseTo(0.96);
  });
});

describe('representativeMinuteOfDay', () => {
  it('keeps the local time when it is in the slot', () => {
    expect(representativeMinuteOfDay('lunch', { hour: 14, minute: 10 })).toBe(
      14 * 60 + 10
    );
    expect(
      representativeMinuteOfDay('late_evening', { hour: 1, minute: 0 })
    ).toBe(60);
  });

  it('uses the middle of the slot when the local time is outside it', () => {
    expect(
      representativeMinuteOfDay('breakfast', { hour: 21, minute: 0 })
    ).toBe(7 * 60 + 30);
    expect(representativeMinuteOfDay('dinner', { hour: 8, minute: 0 })).toBe(
      20 * 60
    );
  });

  it('ends the late-evening slot at midnight', () => {
    expect(
      representativeMinuteOfDay('late_evening', { hour: 12, minute: 0 })
    ).toBe(23 * 60);
  });
});
