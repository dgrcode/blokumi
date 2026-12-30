import { describe, expect, it } from 'vitest';
import { modelChoiceSchema } from '../schemas/model-catalog';

describe('modelChoiceSchema', () => {
  it('accepts a catalog model', () => {
    expect(
      modelChoiceSchema.safeParse({ provider: 'openai', model: 'gpt-6-luna' })
        .success
    ).toBe(true);
  });

  it('accepts a free model', () => {
    expect(
      modelChoiceSchema.safeParse({ provider: 'free', model: 'qwen3.8-27b' })
        .success
    ).toBe(true);
  });

  it('refuses a model that the catalog does not offer for the provider', () => {
    const result = modelChoiceSchema.safeParse({
      provider: 'free',
      model: 'gpt-6-luna',
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['model']);
  });

  it('refuses a provider that is not in the catalog', () => {
    expect(
      modelChoiceSchema.safeParse({
        provider: 'retired',
        model: 'retired-model',
      }).success
    ).toBe(false);
  });
});
