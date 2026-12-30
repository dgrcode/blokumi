import path from 'node:path';
import { Agent, fetch as directFetch } from 'undici';
import { isPostHogHost } from '@workspace/shared/utils/mock-fetch';
import {
  cassetteIdOf,
  cassettePath,
  fromCassette,
  isCassetteHost,
  readCassette,
  toCassette,
  writeCassette,
} from './cassettes';
import { handleResend } from './inbox';
import type { MockMode } from './mode';

const mockRoutePrefix = '/api/mocks/';

const cassetteRoot = path.join(process.cwd(), 'mocks', 'cassettes');

/** Sends a request to the real service, past the mock dispatcher. */
const directAgent = new Agent();

/** Request headers that describe the hop to the mock route, not the call. */
const hopHeaders = [
  'host',
  'connection',
  'keep-alive',
  'transfer-encoding',
  'te',
  'trailer',
  'upgrade',
  'content-length',
  'accept-encoding',
];

function mockError(status: number, message: string) {
  console.error(`[mocks] ${message}`);
  return Response.json({ error: { message } }, { status });
}

/**
 * The third-party URL that a request to `/api/mocks/<host>/<path>` stands for.
 */
export function originalUrlOf(request: Request): URL {
  const url = new URL(request.url);
  const rest = url.pathname.slice(mockRoutePrefix.length);
  return new URL(`https://${rest}${url.search}`);
}

async function replayOrRecord(
  request: Request,
  original: URL,
  mode: Exclude<MockMode, null>
): Promise<Response> {
  const body = request.method === 'GET' ? '' : await request.text();
  const id = cassetteIdOf(original, body);
  if ('error' in id) return mockError(404, id.error);

  const file = cassettePath(cassetteRoot, id);
  const relativeFile = path.relative(process.cwd(), file);

  if (mode === 'replay') {
    const cassette = await readCassette(file);
    return cassette
      ? fromCassette(cassette)
      : mockError(
          404,
          `No cassette for ${id.host} ${id.kind} "${id.key}" (${relativeFile}). Record it with MOCK_SERVICES=record.`
        );
  }

  const headers = new Headers(request.headers);
  for (const name of hopHeaders) headers.delete(name);

  const response = await directFetch(original, {
    method: request.method,
    headers,
    body: body || undefined,
    dispatcher: directAgent,
  });
  const cassette = await toCassette(
    id.key,
    { method: request.method, url: original.href },
    response
  );
  await writeCassette(file, cassette);
  console.info(`[mocks] recorded ${relativeFile}`);
  return fromCassette(cassette);
}

/**
 * Answers a request to the mock route in place of the third-party service
 * that it stands for. A host without a mock gets a 404 that names it.
 */
export async function handleMockRequest(
  request: Request,
  mode: Exclude<MockMode, null>
): Promise<Response> {
  const original = originalUrlOf(request);
  const host = original.hostname;

  if (isPostHogHost(host)) return Response.json({ status: 1 });
  if (host === 'api.resend.com') {
    return handleResend(request, original.pathname);
  }
  if (isCassetteHost(host)) return replayOrRecord(request, original, mode);

  return mockError(404, `No mock for ${host}`);
}
