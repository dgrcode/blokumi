import { findCatalogModel } from '@workspace/shared/schemas/model-catalog';
import type { ModelChoice } from '@workspace/shared/types/model-catalog';

export * from './types';
export { callOpenRouter } from './openrouter';

/**
 * The OpenRouter model id for a user's choice. Throws for a choice that is
 * not in `modelCatalog`.
 */
export function modelIdOf(choice: ModelChoice): string {
  const entry = findCatalogModel(choice.provider, choice.model);
  if (!entry) {
    throw new Error(`${choice.provider}/${choice.model} is not in the catalog`);
  }
  return entry.gatewayId;
}
