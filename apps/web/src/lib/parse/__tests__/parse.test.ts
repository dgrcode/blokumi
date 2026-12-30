import { describe, expect, it, vi } from 'vitest';
import type { ParseRequest, ParseResult } from '@workspace/shared/types/parse';
import { runParse } from '../parse';
import { renderUserPrompt } from '../prompt';
import { ModelProviderError, type ModelProvider } from '../providers';

const bread = {
  id: 'product_bread',
  name: 'Sourdough bread',
  nutritionPer100g: {
    caloriesKcal: 260,
    proteinGrams: 9,
    carbohydrateGrams: 48,
    fatGrams: 2,
  },
};

function requestWith(overrides: Partial<ParseRequest> = {}): ParseRequest {
  return {
    text: 'two slices of toast',
    candidates: [bread],
    localTime: { hour: 8, minute: 15 },
    ...overrides,
  };
}

const goodResult: ParseResult = {
  title: 'Toast',
  summary: 'Read two slices of sourdough bread.',
  entryProducts: [
    {
      product: { kind: 'saved', productId: 'product_bread' },
      amountGrams: 60,
      confidence: 0.9,
    },
  ],
  isBestGuess: false,
};

function providerReturning(json: unknown): ModelProvider {
  return vi.fn(async () => ({ json, inputTokens: 1200, outputTokens: 180 }));
}

function runWith(provider: ModelProvider, request = requestWith()) {
  return runParse({
    request,
    model: 'openai/gpt-6-luna',
    apiKey: 'test-key',
    provider,
    trace: false,
  });
}

describe('renderUserPrompt', () => {
  it('lists each candidate with its id and per-100g nutrition', () => {
    const prompt = renderUserPrompt(requestWith());

    expect(prompt).toContain('product_bread');
    expect(prompt).toContain('260 kcal');
    expect(prompt).toContain('two slices of toast');
  });

  it('shows the tags of a candidate, and nothing for a candidate without tags', () => {
    const tagged = renderUserPrompt(
      requestWith({ candidates: [{ ...bread, tags: ['pan', 'toast'] }] })
    );

    expect(tagged).toContain('(also: pan, toast)');
    expect(renderUserPrompt(requestWith())).not.toContain('also:');
  });

  it('tells the model to create new products when none are saved', () => {
    const prompt = renderUserPrompt(requestWith({ candidates: [] }));

    expect(prompt).toContain('use "new" for every item');
  });

  it('pads the local time so the model reads a clock', () => {
    const prompt = renderUserPrompt(
      requestWith({ localTime: { hour: 9, minute: 5 } })
    );

    expect(prompt).toContain('09:05');
  });

  it('points the model at the photo when there is no text', () => {
    const prompt = renderUserPrompt(
      requestWith({
        text: undefined,
        images: [{ mediaType: 'image/jpeg', base64: 'abc' }],
      })
    );

    expect(prompt).toContain('See the photo.');
  });

  it('tells the model that several photos show one meal', () => {
    const image = { mediaType: 'image/jpeg', base64: 'abc' } as const;
    const prompt = renderUserPrompt(
      requestWith({ text: undefined, images: [image, image] })
    );

    expect(prompt).toContain('See the photos.');
    expect(prompt).toContain('Count each food once');
  });
});

describe('runParse', () => {
  it('returns the resolved result when the model answers well', async () => {
    const outcome = await runWith(providerReturning(goodResult));

    expect(outcome.status).toBe('ok');
    expect(outcome.status === 'ok' && outcome.result.slot).toBe('breakfast');
    expect(outcome.inputTokens).toBe(1200);
  });

  it('passes the photos through to the provider', async () => {
    const provider = providerReturning(goodResult);
    const images = [{ mediaType: 'image/jpeg', base64: 'abc' }] as const;

    await runWith(provider, requestWith({ images: [...images] }));

    expect(provider).toHaveBeenCalledWith(
      expect.objectContaining({ images, model: 'openai/gpt-6-luna' })
    );
  });

  it('reports invalid when the answer does not match the contract', async () => {
    const outcome = await runWith(
      providerReturning({ ...goodResult, entryProducts: [] })
    );

    expect(outcome.status).toBe('invalid');
    expect(outcome.status !== 'ok' && outcome.issues[0]).toContain(
      'entryProducts'
    );
  });

  it('reports invalid when the model invents a product id', async () => {
    const outcome = await runWith(
      providerReturning({
        ...goodResult,
        entryProducts: [
          {
            product: { kind: 'saved', productId: 'product_invented' },
            amountGrams: 60,
            confidence: 0.9,
          },
        ],
      })
    );

    expect(outcome.status).toBe('invalid');
    expect(outcome.status !== 'ok' && outcome.issues[0]).toContain(
      'product_invented'
    );
  });

  it('reports a provider error rather than throwing', async () => {
    const provider: ModelProvider = vi.fn(async () => {
      throw new ModelProviderError('OpenRouter returned 429', 429);
    });

    const outcome = await runWith(provider);

    expect(outcome.status).toBe('provider_error');
    expect(outcome.status !== 'ok' && outcome.issues[0]).toContain('429');
  });

  it('records how long the call took for every outcome', async () => {
    const outcome = await runWith(providerReturning({ nonsense: true }));

    expect(outcome.latencyMs).toBeGreaterThanOrEqual(0);
  });
});
