import type { NutritionTarget } from '@/db/schema';
import {
  blockExplanation,
  blocksPerDay,
  blocksTargetSummary,
  caloriesSummary,
  dailyTargets,
  draftCalorieAmount,
  draftFromSaved,
  fatMultiplierOf,
  getCalorieTargetStatus,
  isSameDraft,
  macrosTargetSummary,
  validateTargets,
} from '../model';

function savedTargets(
  values: Pick<NutritionTarget, 'calories' | 'protein' | 'carbohydrate' | 'fat'>
): NutritionTarget {
  return {
    id: 'targets',
    userId: 'user',
    effectiveFrom: new Date(0),
    createdAt: new Date(0),
    ...values,
  };
}

const defaultDraft = draftFromSaved(dailyTargets(undefined));

describe('targets model', () => {
  it('uses an inclusive five-percent window for calendar calories', () => {
    expect(getCalorieTargetStatus(1899, 2000)).toBe('under');
    expect(getCalorieTargetStatus(1900, 2000)).toBe('met');
    expect(getCalorieTargetStatus(2100, 2000)).toBe('met');
    expect(getCalorieTargetStatus(2101, 2000)).toBe('over');
    expect(getCalorieTargetStatus(2101, 2200)).toBe('met');
  });

  it('starts the draft at 25 blocks per day', () => {
    expect(defaultDraft).toEqual({
      blocksPerDay: '25',
      fatMultiplier: 2,
    });
  });

  it('reads the blocks per day of saved targets', () => {
    const targets = dailyTargets(
      savedTargets({ calories: 2730, protein: 210, carbohydrate: 270, fat: 90 })
    );
    expect(blocksPerDay(targets)).toBe(30);
    expect(fatMultiplierOf(targets)).toBe(2);
  });

  it('sets protein, carbs and fat from one blocks-per-day value', () => {
    const draft = {
      ...defaultDraft,
      blocksPerDay: '24',
    };
    expect(validateTargets(draft)).toEqual({
      ok: true,
      targets: { protein: 168, carbohydrate: 216, fat: 72, calories: 2184 },
    });
  });

  it('finds a change of the blocks or the fat multiplier', () => {
    const saved = defaultDraft;
    expect(isSameDraft(saved, { ...saved, blocksPerDay: '25' })).toBe(true);
    expect(isSameDraft(saved, { ...saved, blocksPerDay: '24' })).toBe(false);
    expect(isSameDraft(saved, { ...saved, fatMultiplier: 5 })).toBe(false);
  });

  it('applies the fat multiplier to fat grams', () => {
    const draft = {
      ...defaultDraft,
      fatMultiplier: 5 as const,
    };
    const result = validateTargets(draft);
    expect(result.ok && result.targets.fat).toBe(187.5);
  });

  it('shows the calories of the draft', () => {
    const draft = defaultDraft;
    expect(draftCalorieAmount(draft)).toBe('2,275');
    expect(draftCalorieAmount({ ...draft, blocksPerDay: '' })).toBeUndefined();
  });

  it('explains a block with the daily target of the draft', () => {
    const draft = {
      ...defaultDraft,
      fatMultiplier: 4 as const,
    };
    const explanation =
      'One block contains:\n7 g protein · 9 g carbs · 1.5 g base fat\n\nThe fat multiplier adjusts only fat. With ×4, each block contains 6 g of fat.';
    expect(blockExplanation(draft)).toBe(
      `${explanation}\n\nYour daily target (25 blocks, fat ×4):\n175 g protein\n225 g carbs\n150 g fat\n2,950 kcal`
    );
    expect(blockExplanation({ ...draft, blocksPerDay: '' })).toBe(explanation);
  });

  it('rejects a missing number and a part of a block', () => {
    expect(
      validateTargets({ ...defaultDraft, blocksPerDay: '' })
    ).toMatchObject({ ok: false });
    expect(
      validateTargets({ ...defaultDraft, blocksPerDay: '12.5' })
    ).toMatchObject({ ok: false });
  });

  it('summarises the default target when nothing is saved', () => {
    const targets = dailyTargets(undefined);
    expect(blocksTargetSummary(targets)).toBe('25/day');
    expect(caloriesSummary(targets.calories)).toBe('2,275 kcal');
    expect(macrosTargetSummary(targets)).toBe('P175 / C225 / F75 g');
  });
});

describe('dailyTargets', () => {
  it('uses the same blocks for each macro when nothing is saved', () => {
    expect(dailyTargets(undefined)).toEqual({
      protein: 175,
      carbohydrate: 225,
      fat: 75,
      calories: 2275,
    });
  });

  it('keeps the targets the user has set', () => {
    const saved = { calories: 1500, protein: 140, carbohydrate: 180, fat: 30 };
    expect(dailyTargets(savedTargets(saved))).toEqual(saved);
  });
});

describe('fatMultiplierOf', () => {
  it('calculates the multiplier from the protein and fat grams', () => {
    const targets = (protein: number, fat: number) => ({
      calories: 0,
      protein,
      carbohydrate: 0,
      fat,
    });
    expect(fatMultiplierOf(targets(175, 37.5))).toBe(1);
    expect(fatMultiplierOf(targets(175, 112.5))).toBe(3);
    expect(fatMultiplierOf(targets(87.5, 56.3))).toBe(3);
    expect(fatMultiplierOf(targets(0, 0))).toBe(1);
  });
});
