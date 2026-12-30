import type { z } from 'zod';
import type {
  decisionProductSchema,
  sameProductRequestSchema,
} from '@workspace/shared/schemas/decisions';

export type DecisionProduct = z.infer<typeof decisionProductSchema>;
export type SameProductRequest = z.infer<typeof sameProductRequestSchema>;
