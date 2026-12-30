import 'server-only';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { mockMode } from '@/lib/mocks/mode';
import env from '@/env';

/**
 * R2 credentials are optional, so the client is built on first use and the
 * error names the missing variables rather than failing at import time in
 * projects that never upload anything.
 */
function requireConfig() {
  const {
    R2_ACCOUNT_ID,
    R2_ACCESS_KEY_ID,
    R2_SECRET_ACCESS_KEY,
    R2_BUCKET,
    R2_PUBLIC_URL,
  } = env;

  const missing = Object.entries({
    R2_ACCOUNT_ID,
    R2_ACCESS_KEY_ID,
    R2_SECRET_ACCESS_KEY,
    R2_BUCKET,
    R2_PUBLIC_URL,
  })
    .filter(([, value]) => !value)
    .map(([name]) => name);

  if (missing.length > 0) {
    throw new Error(`Object storage is not configured: ${missing.join(', ')}`);
  }

  return {
    accountId: R2_ACCOUNT_ID!,
    accessKeyId: R2_ACCESS_KEY_ID!,
    secretAccessKey: R2_SECRET_ACCESS_KEY!,
    bucket: R2_BUCKET!,
    publicUrl: R2_PUBLIC_URL!,
  };
}

/** The longest time one upload may take before it is aborted. */
const uploadTimeoutMs = 20_000;

let client: S3Client | undefined;

function getClient(config: ReturnType<typeof requireConfig>) {
  client ??= new S3Client({
    region: 'auto',
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });

  return client;
}

export async function uploadObject({
  key,
  body,
  contentType,
}: {
  key: string;
  body: Buffer | Uint8Array;
  contentType: string;
}): Promise<string> {
  if (mockMode) throw new Error('Object storage is off in mock mode');
  const config = requireConfig();

  await getClient(config).send(
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
    }),
    { abortSignal: AbortSignal.timeout(uploadTimeoutMs) }
  );

  return `${config.publicUrl.replace(/\/$/, '')}/${key}`;
}
