import type { z } from 'zod';
import type {
  fatBlockMultiplierSchema,
  nutritionSnapshotSchema,
  nutritionTargetsSchema,
  productMethodValues,
  slotSchema,
} from '@workspace/shared/schemas/nutrition';

export type ProductMethod = (typeof productMethodValues)[number];
export type Slot = z.infer<typeof slotSchema>;
export type NutritionSnapshot = z.infer<typeof nutritionSnapshotSchema>;
export type NutritionTargets = z.infer<typeof nutritionTargetsSchema>;
export type FatBlockMultiplier = z.infer<typeof fatBlockMultiplierSchema>;
