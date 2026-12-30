import { handleMockRequest } from '@/lib/mocks/handle';
import { mockMode } from '@/lib/mocks/mode';

async function handler(request: Request) {
  if (!mockMode) return new Response('Not Found', { status: 404 });
  return handleMockRequest(request, mockMode);
}

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
