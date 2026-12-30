import { describe, expect, it, vi } from 'vitest';
import { DecisionError } from '../openrouter';
import { decideSameProduct, sameProductThreshold } from '../same-product';

const request = {
  saved: { name: 'Cooked white beans', brand: null },
  found: { name: 'Cacao en Polvo Puro', brand: 'Valor' },
};

function fetchReturning(status: number, body: unknown) {
  return vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  })) as unknown as typeof fetch;
}

function call(fetchImpl: typeof fetch) {
  return decideSameProduct({
    request,
    model: 'typesafe/jev-1.14',
    apiKey: 'key',
    fetchImpl,
  });
}

describe('decideSameProduct', () => {
  it('sends one noul question about both products', async () => {
    const fetchImpl = fetchReturning(200, {
      answers: { same_product: { type: 'noul', noul: 0.04 } },
      usage: { input_tokens: 120, output_tokens: 3, cost: 0.000005 },
    });
    await call(fetchImpl);

    const [url, init] = vi.mocked(fetchImpl).mock.calls[0]!;
    expect(url).toBe('https://openrouter.ai/api/alpha/decisions');
    const body = JSON.parse(init!.body as string);
    expect(body).toMatchObject({
      model: 'typesafe/jev-1.14',
      state: {
        saved_product: 'Cooked white beans',
        found_product: 'Cacao en Polvo Puro (Valor)',
      },
      questions: { same_product: { type: 'noul' } },
    });
    expect(body.questions.same_product.criteria).toHaveProperty('true');
    expect(body.questions.same_product.criteria).toHaveProperty('false');
  });

  it('is the same product from the threshold up', async () => {
    const below = await call(
      fetchReturning(200, {
        answers: { same_product: { noul: sameProductThreshold - 0.01 } },
      })
    );
    const at = await call(
      fetchReturning(200, {
        answers: { same_product: { noul: sameProductThreshold } },
      })
    );
    expect(below.same).toBe(false);
    expect(at.same).toBe(true);
  });

  it('throws with the status when OpenRouter refuses the call', async () => {
    const error = await call(
      fetchReturning(402, { error: { code: 402, message: 'No credit' } })
    ).catch(cause => cause);
    expect(error).toBeInstanceOf(DecisionError);
    expect(error).toMatchObject({ status: 402, message: 'No credit' });
  });

  it('throws when the answer is missing', async () => {
    await expect(call(fetchReturning(200, { answers: {} }))).rejects.toThrow(
      'did not answer same_product'
    );
  });
});
