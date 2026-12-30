import 'server-only';
import { NextResponse } from 'next/server';
import env from '@/env';

export async function GET() {
  const commitHash = env.COMMIT_HASH
    ? env.COMMIT_HASH.substring(0, 7)
    : undefined;

  return NextResponse.json(
    {
      commit: commitHash,
      nodeEnv: process.env.NODE_ENV,
      runtimeEnv: env.RUNTIME_ENV,
    },
    {
      headers: {
        'Cache-Control':
          'no-store, no-cache, must-revalidate, proxy-revalidate',
        Pragma: 'no-cache',
        Expires: '0',
      },
    }
  );
}
