import type { z } from 'zod';
import type {
  parseCandidateProductSchema,
  parseImageSchema,
  parseRequestSchema,
  parseResultSchema,
} from '@workspace/shared/schemas/parse';
import type { Slot } from '@workspace/shared/types/nutrition';

export type ParseImage = z.infer<typeof parseImageSchema>;
export type ParseCandidateProduct = z.infer<typeof parseCandidateProductSchema>;
export type ParseRequest = z.infer<typeof parseRequestSchema>;
export type ParseResult = z.infer<typeof parseResultSchema>;

/** A parse result whose slot is settled. See `resolveParseResult`. */
export type ResolvedParseResult = ParseResult & { slot: Slot };
