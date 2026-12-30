import { slotValues } from '@workspace/shared/schemas/nutrition';
import type { Slot } from '@workspace/shared/types/nutrition';

/** Short slot labels as the design shows them. */
export const slotLabels: Record<Slot, string> = {
  breakfast: 'Breakfast',
  mid_morning: 'Mid-morning',
  lunch: 'Lunch',
  mid_afternoon: 'Afternoon',
  dinner: 'Dinner',
  late_evening: 'Late',
};

export function isSlot(value: unknown): value is Slot {
  return (
    typeof value === 'string' &&
    (slotValues as readonly string[]).includes(value)
  );
}
