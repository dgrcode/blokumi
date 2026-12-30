import { z } from 'zod';

/**
 * The groups of models on the AI setup screen. `free` holds OpenRouter's free
 * models, which come from several companies.
 */
export const modelProviderValues = ['openai', 'free'] as const;
export const modelProviderSchema = z.enum(modelProviderValues);

/**
 * One model a user can choose. `id` is the id the user sees. `gatewayId` is
 * the id OpenRouter takes.
 */
export interface CatalogModel {
  id: string;
  gatewayId: string;
}

/** The models that a user can choose on the AI setup screen, by group. */
export const modelCatalog: Record<
  z.infer<typeof modelProviderSchema>,
  { label: string; models: readonly CatalogModel[] }
> = {
  openai: {
    label: 'OpenAI',
    models: [
      { id: 'gpt-6-luna', gatewayId: 'openai/gpt-6-luna' },
      { id: 'gpt-6-sol', gatewayId: 'openai/gpt-6-sol' },
    ],
  },
  free: {
    label: 'Free · OpenRouter',
    models: [
      { id: 'qwen3.8-27b', gatewayId: 'qwen/qwen3.8-27b:free' },
      {
        id: 'nemotron-3-super-120b',
        gatewayId: 'nvidia/nemotron-3-super-120b-a12b:free',
      },
    ],
  },
};

/** The catalog entry for a provider and model id, or undefined. */
export function findCatalogModel(
  provider: z.infer<typeof modelProviderSchema>,
  model: string
): CatalogModel | undefined {
  return modelCatalog[provider].models.find(entry => entry.id === model);
}

/**
 * The model that the user chose for a parse. Only a model in `modelCatalog`
 * passes.
 */
export const modelChoiceSchema = z
  .object({
    provider: modelProviderSchema,
    model: z.string().min(1),
  })
  .refine(
    choice => findCatalogModel(choice.provider, choice.model) !== undefined,
    {
      message: 'That model is not offered for this provider',
      path: ['model'],
    }
  );
