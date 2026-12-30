import type {
  ParseRequest,
  ParseResult,
  ResolvedParseResult,
} from '@workspace/shared/types/parse';
import { slotFromClock } from '@workspace/shared/utils/nutrition';

type ParseResolution =
  | { ok: true; value: ResolvedParseResult }
  | { ok: false; issues: string[] };

/**
 * Checks a model result against the request that produced it, and fills in the
 * slot.
 *
 * `parseResultSchema` cannot do either job. It validates one object in
 * isolation, so it cannot know which product ids the request offered, and it
 * leaves `slot` optional because the model may omit it.
 *
 * A saved-product id that the request did not offer is fatal: the model
 * invented it, and saving it would reference a product that does not exist.
 *
 * The slot is the slot that the model read from the input, else the slot of
 * the clock.
 */
export function resolveParseResult(
  result: ParseResult,
  request: ParseRequest
): ParseResolution {
  const candidateIds = new Set(request.candidates.map(product => product.id));
  const issues: string[] = [];

  result.entryProducts.forEach((entryProduct, index) => {
    if (
      entryProduct.product.kind === 'saved' &&
      !candidateIds.has(entryProduct.product.productId)
    ) {
      issues.push(
        `Entry product ${index} matched product ${entryProduct.product.productId}, which the request did not offer`
      );
    }
  });

  if (issues.length > 0) return { ok: false, issues };

  const slot = result.slot ?? slotFromClock(request.localTime);

  return { ok: true, value: { ...result, slot } };
}
