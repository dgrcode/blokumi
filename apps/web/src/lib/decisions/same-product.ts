import type {
  DecisionProduct,
  SameProductRequest,
} from '@workspace/shared/types/decisions';
import { askDecisionModel } from './openrouter';

/** The lowest probability of yes that counts as the same product. */
export const sameProductThreshold = 0.8;

function describe(product: DecisionProduct) {
  return product.brand ? `${product.name} (${product.brand})` : product.name;
}

/**
 * Asks the decision model if the saved product and the found product are the
 * same food. Returns the probability of yes and the call usage. Throws
 * `DecisionError` when the call fails.
 */
export async function decideSameProduct(input: {
  request: SameProductRequest;
  model: string;
  apiKey: string;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}) {
  const { nouls, inputTokens, costUsd } = await askDecisionModel({
    model: input.model,
    apiKey: input.apiKey,
    state: {
      saved_product: describe(input.request.saved),
      found_product: describe(input.request.found),
    },
    questions: {
      same_product: {
        type: 'noul',
        instructions:
          'Do the saved product and the found product name the same kind of food?',
        criteria: {
          true: 'The same kind of food, even when one name is generic, in another language, or has a brand that the other lacks.',
          false:
            'Different kinds of food, for example white beans and cocoa powder.',
        },
      },
    },
    signal: input.signal,
    fetchImpl: input.fetchImpl,
  });

  const probability = nouls.same_product!;
  return {
    same: probability >= sameProductThreshold,
    threshold: sameProductThreshold,
    probability,
    inputTokens,
    costUsd,
  };
}
