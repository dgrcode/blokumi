import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  chat: vi.fn(),
  createOpenRouterText: vi.fn(),
}));

vi.mock('@tanstack/ai', () => ({ chat: mocks.chat }));
vi.mock('@arizeai/openinference-tanstack-ai', () => ({
  openInferenceMiddleware: () => ({ name: 'tracing' }),
}));
vi.mock('@tanstack/ai-openrouter', () => ({
  createOpenRouterText: mocks.createOpenRouterText,
}));

const { callOpenRouter, isOpenRouterModel } =
  await import('../providers/openrouter');
const { ModelProviderError } = await import('../providers/types');

const request = {
  model: 'openai/gpt-6-luna',
  apiKey: 'openrouter-key',
  systemPrompt: 'system',
  userPrompt: 'user',
  trace: false,
};

function chatOptions() {
  const call = mocks.chat.mock.calls[0];
  if (!call) throw new Error('chat was not called');
  return call[0];
}

beforeEach(() => {
  mocks.chat.mockReset();
  mocks.createOpenRouterText.mockReset();
  mocks.createOpenRouterText.mockReturnValue({ adapter: true });
  mocks.chat.mockResolvedValue({ title: 'Toast' });
});

describe('callOpenRouter', () => {
  it.each([true, false])('traces the call only on request: %s', async trace => {
    await callOpenRouter({ ...request, trace });

    const { middleware } = chatOptions();
    expect(
      middleware.some((item: { name?: string }) => item.name === 'tracing')
    ).toBe(trace);
  });

  it('passes the model and the caller key to the adapter', async () => {
    await callOpenRouter(request);

    expect(mocks.createOpenRouterText).toHaveBeenCalledWith(
      'openai/gpt-6-luna',
      'openrouter-key'
    );
  });

  it('asks for JSON with a plain JSON Schema, so that runParse validates', async () => {
    await callOpenRouter(request);

    const { outputSchema } = chatOptions();
    expect(outputSchema.$schema).toBeUndefined();
    expect(outputSchema['~standard']).toBeUndefined();
    expect(outputSchema.properties.entryProducts.type).toBe('array');
  });

  it('routes only to hosts that keep no prompt and support every parameter', async () => {
    await callOpenRouter(request);

    expect(chatOptions().modelOptions.provider).toEqual({
      dataCollection: 'deny',
      requireParameters: true,
    });
  });

  it('limits the completion tokens of a parse', async () => {
    await callOpenRouter(request);

    expect(chatOptions().modelOptions.maxCompletionTokens).toBe(8192);
  });

  it('returns the answer as it arrives', async () => {
    const response = await callOpenRouter(request);

    expect(response.json).toEqual({ title: 'Toast' });
  });

  it('keeps the HTTP status of a failed call', async () => {
    mocks.chat.mockRejectedValue(
      Object.assign(new Error('Service Unavailable'), { statusCode: 503 })
    );

    await expect(callOpenRouter(request)).rejects.toBeInstanceOf(
      ModelProviderError
    );
    await expect(callOpenRouter(request)).rejects.toMatchObject({
      status: 503,
    });
  });

  it('fails before it calls the gateway for an id without a creator', async () => {
    await expect(
      callOpenRouter({ ...request, model: 'gpt-6-luna' })
    ).rejects.toThrow(/does not serve model/);

    expect(mocks.chat).not.toHaveBeenCalled();
  });
});

describe('isOpenRouterModel', () => {
  it('accepts a creator/model id, with or without a variant', () => {
    expect(isOpenRouterModel('openai/gpt-6-luna')).toBe(true);
    expect(isOpenRouterModel('nvidia/nemotron-3-super-120b-a12b:free')).toBe(
      true
    );
  });

  it('refuses a model id without a creator', () => {
    expect(isOpenRouterModel('gpt-6-luna')).toBe(false);
  });
});
