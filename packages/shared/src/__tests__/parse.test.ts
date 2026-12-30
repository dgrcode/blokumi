import { describe, expect, it } from 'vitest';
import {
  maxParseImageBase64Length,
  maxParseImages,
  parseRequestSchema,
  parseResultSchema,
} from '../schemas/parse';
import type {
  ParseCandidateProduct,
  ParseRequest,
  ParseResult,
} from '../types/parse';
import { resolveParseResult } from '../utils/parse';

const bread: ParseCandidateProduct = {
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
    text: 'toast with olive oil and serrano ham',
    candidates: [bread],
    localTime: { hour: 8, minute: 15 },
    ...overrides,
  };
}

function resultWith(overrides: Partial<ParseResult> = {}): ParseResult {
  return {
    title: 'Toast with olive oil and ham',
    summary: 'Read bread, olive oil and serrano ham from the text.',
    entryProducts: [
      {
        product: { kind: 'saved', productId: 'product_bread' },
        amountGrams: 60,
        confidence: 0.9,
      },
    ],
    isBestGuess: false,
    ...overrides,
  };
}

describe('parseRequestSchema', () => {
  it('accepts a request that carries only text', () => {
    expect(parseRequestSchema.parse(requestWith())).toMatchObject({
      text: 'toast with olive oil and serrano ham',
    });
  });

  it('accepts a request that carries only photos', () => {
    const request = parseRequestSchema.parse({
      images: [
        { mediaType: 'image/jpeg', base64: 'abc' },
        { mediaType: 'image/png', base64: 'def' },
      ],
      candidates: [],
      localTime: { hour: 13, minute: 0 },
    });

    expect(request.images?.map(image => image.mediaType)).toEqual([
      'image/jpeg',
      'image/png',
    ]);
  });

  it('rejects an empty list of photos', () => {
    expect(() =>
      parseRequestSchema.parse(requestWith({ images: [] }))
    ).toThrow();
  });

  it('rejects more than the most photos a parse accepts', () => {
    const image = { mediaType: 'image/jpeg', base64: 'abc' } as const;
    expect(() =>
      parseRequestSchema.parse(
        requestWith({ images: Array(maxParseImages + 1).fill(image) })
      )
    ).toThrow();
  });

  it('rejects photos that are too large together', () => {
    const image = {
      mediaType: 'image/jpeg',
      base64: 'a'.repeat(maxParseImageBase64Length),
    } as const;
    expect(() =>
      parseRequestSchema.parse(requestWith({ images: [image, image, image] }))
    ).toThrow();
  });

  it('rejects a request with neither text nor photos', () => {
    expect(() =>
      parseRequestSchema.parse({
        candidates: [],
        localTime: { hour: 13, minute: 0 },
      })
    ).toThrow();
  });

  it('rejects an image format that providers do not accept', () => {
    expect(() =>
      parseRequestSchema.parse({
        images: [{ mediaType: 'image/heic', base64: 'abc' }],
        candidates: [],
        localTime: { hour: 13, minute: 0 },
      })
    ).toThrow();
  });

  it('rejects an out-of-range local time', () => {
    expect(() =>
      parseRequestSchema.parse(
        requestWith({ localTime: { hour: 24, minute: 0 } })
      )
    ).toThrow();
  });
});

describe('parseResultSchema', () => {
  it('accepts a new product with its own nutrition', () => {
    const result = parseResultSchema.parse(
      resultWith({
        entryProducts: [
          {
            product: {
              kind: 'new',
              name: 'Serrano ham',
              nutritionPer100g: {
                caloriesKcal: 241,
                proteinGrams: 31,
                carbohydrateGrams: 0,
                fatGrams: 13,
              },
            },
            amountGrams: 30,
            confidence: 0.6,
          },
        ],
      })
    );

    expect(result.entryProducts[0]!.product).toMatchObject({ kind: 'new' });
  });

  it('rejects an entry with no entry products', () => {
    expect(() =>
      parseResultSchema.parse(resultWith({ entryProducts: [] }))
    ).toThrow();
  });

  it('rejects a zero or negative amount', () => {
    expect(() =>
      parseResultSchema.parse(
        resultWith({
          entryProducts: [
            {
              product: { kind: 'saved', productId: 'product_bread' },
              amountGrams: 0,
              confidence: 0.9,
            },
          ],
        })
      )
    ).toThrow();
  });

  it('rejects a confidence outside 0 to 1', () => {
    expect(() =>
      parseResultSchema.parse(
        resultWith({
          entryProducts: [
            {
              product: { kind: 'saved', productId: 'product_bread' },
              amountGrams: 60,
              confidence: 1.5,
            },
          ],
        })
      )
    ).toThrow();
  });
});

describe('resolveParseResult', () => {
  it('rejects a saved product that the request did not offer', () => {
    const resolution = resolveParseResult(
      resultWith({
        entryProducts: [
          {
            product: { kind: 'saved', productId: 'product_invented' },
            amountGrams: 60,
            confidence: 0.9,
          },
        ],
      }),
      requestWith()
    );

    expect(resolution.ok).toBe(false);
    expect(resolution.ok === false && resolution.issues[0]).toContain(
      'product_invented'
    );
  });

  it('accepts a new product without checking it against the candidates', () => {
    const resolution = resolveParseResult(
      resultWith({
        entryProducts: [
          {
            product: {
              kind: 'new',
              name: 'Olive oil',
              nutritionPer100g: {
                caloriesKcal: 884,
                proteinGrams: 0,
                carbohydrateGrams: 0,
                fatGrams: 100,
              },
            },
            amountGrams: 10,
            confidence: 0.5,
          },
        ],
      }),
      requestWith()
    );

    expect(resolution.ok).toBe(true);
  });

  it('reports every invented product, not only the first', () => {
    const resolution = resolveParseResult(
      resultWith({
        entryProducts: [
          {
            product: { kind: 'saved', productId: 'product_a' },
            amountGrams: 60,
            confidence: 0.9,
          },
          {
            product: { kind: 'saved', productId: 'product_b' },
            amountGrams: 30,
            confidence: 0.9,
          },
        ],
      }),
      requestWith()
    );

    expect(resolution.ok === false && resolution.issues).toHaveLength(2);
  });

  it('uses the slot the model returned over the slot of the clock', () => {
    const resolution = resolveParseResult(
      resultWith({ slot: 'breakfast' }),
      requestWith({ localTime: { hour: 13, minute: 0 } })
    );

    expect(resolution.ok === true && resolution.value.slot).toBe('breakfast');
  });

  it('falls back to the clock when the model gives no slot', () => {
    const resolution = resolveParseResult(
      resultWith(),
      requestWith({ localTime: { hour: 8, minute: 15 } })
    );

    expect(resolution.ok === true && resolution.value.slot).toBe('breakfast');
  });
});
