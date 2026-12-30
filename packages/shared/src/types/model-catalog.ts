import type { z } from 'zod';
import type {
  modelChoiceSchema,
  modelProviderSchema,
} from '@workspace/shared/schemas/model-catalog';

export type ModelProvider = z.infer<typeof modelProviderSchema>;
export type ModelChoice = z.infer<typeof modelChoiceSchema>;
