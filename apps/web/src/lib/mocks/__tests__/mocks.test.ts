import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { renderUserPrompt } from '@/lib/parse/prompt';
import {
  cassetteIdOf,
  cassettePath,
  fromCassette,
  readCassette,
  toCassette,
  writeCassette,
} from '../cassettes';
import { handleMockRequest, originalUrlOf } from '../handle';

const chatUrl = new URL('https://openrouter.ai/api/v1/chat/completions');

function chatBody(text: string) {
  const prompt = renderUserPrompt({
    text,
    candidates: [],
    localTime: { hour: 8, minute: 30 },
  });
  return JSON.stringify({
    model: 'openai/gpt-6-luna',
    messages: [
      { role: 'system', content: 'rules' },
      { role: 'user', content: [{ type: 'text', text: prompt }] },
    ],
  });
}

describe('cassetteIdOf', () => {
  it('keys a parse on the meal text alone', () => {
    expect(cassetteIdOf(chatUrl, chatBody('two eggs\nand toast'))).toEqual({
      host: 'openrouter.ai',
      kind: 'parse',
      key: 'two eggs\nand toast',
    });
  });

  it('keys a decision on the two product names', () => {
    const body = JSON.stringify({
      state: { saved_product: 'Oat milk', found_product: 'Avena (Alpro)' },
    });
    expect(
      cassetteIdOf(new URL('https://openrouter.ai/api/alpha/decisions'), body)
    ).toEqual({
      host: 'openrouter.ai',
      kind: 'decisions',
      key: 'Oat milk | Avena (Alpro)',
    });
  });

  it('keys Open Food Facts on the barcode and on the search text', () => {
    expect(
      cassetteIdOf(
        new URL(
          'https://world.openfoodfacts.org/api/v2/product/8410000?fields=code'
        ),
        ''
      )
    ).toEqual({
      host: 'world.openfoodfacts.org',
      kind: 'product',
      key: '8410000',
    });
    expect(
      cassetteIdOf(
        new URL('https://search.openfoodfacts.org/search?q=oat+milk'),
        ''
      )
    ).toEqual({
      host: 'search.openfoodfacts.org',
      kind: 'search',
      key: 'oat milk',
    });
  });

  it('names an unknown path and a missing key', () => {
    expect(
      cassetteIdOf(new URL('https://openrouter.ai/api/v1/models'), '')
    ).toEqual({ error: 'No cassette kind for openrouter.ai/api/v1/models' });
    expect(cassetteIdOf(chatUrl, '{}')).toEqual({
      error: 'openrouter.ai parse: no key in request',
    });
  });
});

describe('cassette files', () => {
  let root: string | undefined;
  afterEach(async () => {
    if (root) await rm(root, { recursive: true });
  });

  it('names the file after a slug of the key', () => {
    expect(
      cassettePath('/c', { host: 'h', kind: 'k', key: 'Oat milk (Alpro)' })
    ).toBe('/c/h/k/oat-milk-alpro.json');
  });

  it('replays a saved answer with its status, type and body', async () => {
    root = await mkdtemp(path.join(tmpdir(), 'cassettes-'));
    const file = path.join(root, 'a.json');
    const sse = 'data: {"x":1}\n\ndata: [DONE]\n\n';

    await writeCassette(
      file,
      await toCassette(
        'k',
        { method: 'POST', url: chatUrl.href },
        new Response(sse, {
          status: 200,
          headers: { 'content-type': 'text/event-stream' },
        })
      )
    );
    const replayed = fromCassette((await readCassette(file))!);

    expect(replayed.status).toBe(200);
    expect(replayed.headers.get('content-type')).toBe('text/event-stream');
    expect(await replayed.text()).toBe(sse);
    expect(await readCassette(path.join(root, 'missing.json'))).toBeNull();
  });
});

describe('handleMockRequest', () => {
  const mockUrl = (rest: string) => `http://localhost:3000/api/mocks/${rest}`;

  it('reads the third-party URL from the mock URL', () => {
    expect(
      originalUrlOf(new Request(mockUrl('us.i.posthog.com/batch/?ver=1'))).href
    ).toBe('https://us.i.posthog.com/batch/?ver=1');
  });

  it('accepts every PostHog call', async () => {
    const response = await handleMockRequest(
      new Request(mockUrl('us.i.posthog.com/batch/'), {
        method: 'POST',
        body: '{}',
      }),
      'replay'
    );
    expect(response.status).toBe(200);
  });

  it('keeps the last Resend email for each recipient', async () => {
    const sent = await handleMockRequest(
      new Request(mockUrl('api.resend.com/emails'), {
        method: 'POST',
        body: JSON.stringify({
          to: 'Maestro+1@example.com',
          subject: 'Verify your email',
          html: '<a href="http://localhost:3000/api/auth/verify-email?token=t&amp;callbackURL=%2F">Verify</a>',
        }),
      }),
      'replay'
    );
    const { id } = (await sent.json()) as { id: string };

    const read = await handleMockRequest(
      new Request(
        mockUrl('api.resend.com/emails?to=maestro%2B1%40example.com')
      ),
      'replay'
    );
    expect(await read.json()).toMatchObject({
      id,
      subject: 'Verify your email',
      links: [
        'http://localhost:3000/api/auth/verify-email?token=t&callbackURL=%2F',
      ],
    });
  });

  it('answers 404 with the key when a cassette is missing', async () => {
    const response = await handleMockRequest(
      new Request(mockUrl('search.openfoodfacts.org/search?q=no-such-food')),
      'replay'
    );
    expect(response.status).toBe(404);
    const body = (await response.json()) as { error: { message: string } };
    expect(body.error.message).toContain('"no-such-food"');
  });

  it('answers 404 for a host without a mock', async () => {
    const response = await handleMockRequest(
      new Request(mockUrl('example.org/')),
      'replay'
    );
    expect(response.status).toBe(404);
  });
});
