import { nanoid } from 'nanoid';

/** An email that the Resend mock received. */
interface MockEmail {
  id: string;
  to: string;
  subject: string;
  html: string | null;
  text: string | null;
  /** The URLs in the email, in order, with `&amp;` decoded. */
  links: string[];
}

const inboxKey = Symbol.for('mockInbox');

/**
 * The last email for each recipient, keyed by the address in lower case.
 * It is on `globalThis`, so it keeps its content when the module reloads.
 */
function inbox(): Map<string, MockEmail> {
  const global = globalThis as typeof globalThis & {
    [inboxKey]?: Map<string, MockEmail>;
  };
  global[inboxKey] ??= new Map();
  return global[inboxKey];
}

function linksOf(html: string | null, text: string | null): string[] {
  const fromHtml = [...(html ?? '').matchAll(/href="([^"]+)"/g)].map(match =>
    match[1]!.replaceAll('&amp;', '&')
  );
  const fromText = [...(text ?? '').matchAll(/https?:\/\/\S+/g)].map(
    match => match[0]
  );
  return [...new Set([...fromHtml, ...fromText])];
}

interface SendBody {
  to?: string | string[];
  subject?: string;
  html?: string;
  text?: string;
}

/**
 * Serves `api.resend.com`. `POST /emails` keeps the email in memory and
 * answers with its id, as Resend does. `GET /emails?to=<address>` answers
 * with the last email to that address, or 404.
 */
export async function handleResend(
  request: Request,
  path: string
): Promise<Response> {
  if (path !== '/emails') {
    return Response.json(
      { message: `The Resend mock does not serve ${path}` },
      { status: 404 }
    );
  }

  if (request.method === 'GET') {
    const to = new URL(request.url).searchParams.get('to')?.toLowerCase();
    const email = to ? inbox().get(to) : undefined;
    return email
      ? Response.json(email)
      : Response.json({ message: `No email to ${to}` }, { status: 404 });
  }

  const body = (await request.json()) as SendBody;
  const id = nanoid();
  const recipients = Array.isArray(body.to) ? body.to : [body.to ?? ''];
  for (const to of recipients) {
    inbox().set(to.toLowerCase(), {
      id,
      to,
      subject: body.subject ?? '',
      html: body.html ?? null,
      text: body.text ?? null,
      links: linksOf(body.html ?? null, body.text ?? null),
    });
  }

  return Response.json({ id });
}
