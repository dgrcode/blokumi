import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { descriptionHeading } from '@/lib/parse/prompt';

/**
 * What selects a cassette. `key` is one field of the request, so two requests
 * that differ only in other fields get the same cassette.
 */
interface CassetteId {
  host: string;
  /** The kind of call on the host, for example `parse` or `search`. */
  kind: string;
  key: string;
}

/** A saved answer of a third-party service. */
interface Cassette {
  key: string;
  request: { method: string; url: string };
  response: {
    status: number;
    contentType: string | null;
    /** The parsed body for a JSON answer, and the raw text otherwise. */
    body: unknown;
  };
}

/** The hosts whose answers are saved as cassettes. */
const cassetteHosts = [
  'openrouter.ai',
  'world.openfoodfacts.org',
  'search.openfoodfacts.org',
] as const;

export function isCassetteHost(host: string): boolean {
  return (cassetteHosts as readonly string[]).includes(host);
}

interface ChatBody {
  messages?: Array<{
    role?: string;
    content?: string | Array<{ type?: string; text?: string }>;
  }>;
}

interface DecisionBody {
  state?: { saved_product?: unknown; found_product?: unknown };
}

function parseJson<T>(body: string): T | null {
  try {
    return JSON.parse(body) as T;
  } catch {
    return null;
  }
}

/** The text after the description heading in the user turn of a parse call. */
function descriptionTextOf(body: string): string | null {
  const marker = `${descriptionHeading}\n`;
  const user = parseJson<ChatBody>(body)?.messages?.find(
    message => message.role === 'user'
  );
  const parts =
    typeof user?.content === 'string'
      ? [user.content]
      : (user?.content ?? []).map(part => part.text ?? '');
  const prompt = parts.find(part => part.includes(marker));
  return prompt ? prompt.slice(prompt.indexOf(marker) + marker.length) : null;
}

function decisionKeyOf(body: string): string | null {
  const state = parseJson<DecisionBody>(body)?.state;
  const saved = state?.saved_product;
  const found = state?.found_product;
  return typeof saved === 'string' && typeof found === 'string'
    ? `${saved} | ${found}`
    : null;
}

/**
 * Selects the cassette for a call to a cassette host. Returns a message that
 * names the problem when the call is not one that the mocks know.
 */
export function cassetteIdOf(
  url: URL,
  body: string
): CassetteId | { error: string } {
  const host = url.hostname;
  const withKey = (kind: string, key: string | null) =>
    key ? { host, kind, key } : { error: `${host} ${kind}: no key in request` };

  if (host === 'openrouter.ai' && url.pathname === '/api/v1/chat/completions') {
    return withKey('parse', descriptionTextOf(body));
  }
  if (host === 'openrouter.ai' && url.pathname === '/api/alpha/decisions') {
    return withKey('decisions', decisionKeyOf(body));
  }
  const product = url.pathname.match(/^\/api\/v2\/product\/([^/]+)$/);
  if (host === 'world.openfoodfacts.org' && product) {
    return withKey('product', decodeURIComponent(product[1]!));
  }
  if (host === 'search.openfoodfacts.org' && url.pathname === '/search') {
    return withKey('search', url.searchParams.get('q'));
  }

  return { error: `No cassette kind for ${host}${url.pathname}` };
}

/**
 * The file of a cassette under `root`. The name is a slug of the key, so two
 * keys with the same slug share one file.
 */
export function cassettePath(root: string, id: CassetteId): string {
  const slug = id.key
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  return path.join(root, id.host, id.kind, `${slug || 'key'}.json`);
}

export async function readCassette(file: string): Promise<Cassette | null> {
  try {
    return JSON.parse(await readFile(file, 'utf8')) as Cassette;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

export async function writeCassette(file: string, cassette: Cassette) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(cassette, null, 2)}\n`);
}

function isJson(contentType: string | null) {
  return contentType?.includes('application/json') ?? false;
}

export async function toCassette(
  key: string,
  request: { method: string; url: string },
  response: Pick<Response, 'status' | 'text'> & {
    headers: Pick<Headers, 'get'>;
  }
): Promise<Cassette> {
  const contentType = response.headers.get('content-type');
  const text = await response.text();
  const body = isJson(contentType) ? (parseJson(text) ?? text) : text;
  return {
    key,
    request,
    response: { status: response.status, contentType, body },
  };
}

export function fromCassette(cassette: Cassette): Response {
  const { status, contentType, body } = cassette.response;
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: contentType ? { 'content-type': contentType } : {},
  });
}
