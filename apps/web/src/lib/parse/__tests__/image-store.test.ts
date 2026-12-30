import { describe, expect, it, vi } from 'vitest';
import type { ParseImage } from '@workspace/shared/types/parse';
import type { uploadObject } from '@/lib/r2';
import { storeParseImages } from '../image-store';

type UploadArgs = Parameters<typeof uploadObject>[0];

const image: ParseImage = { mediaType: 'image/jpeg', base64: 'aGVsbG8=' };

function uploadReturning(url = 'https://cdn.test/parse/u1/abc.jpg') {
  return vi.fn(async (_options: UploadArgs) => url);
}

/** The arguments of one recorded upload. */
function uploadedWith(
  upload: ReturnType<typeof uploadReturning>,
  index = 0
): UploadArgs {
  const call = upload.mock.calls[index];
  if (!call) throw new Error(`upload was not called ${index + 1} time(s)`);
  return call[0];
}

describe('storeParseImages', () => {
  it('returns no urls and uploads nothing when the parse had no photos', async () => {
    const upload = uploadReturning();

    const urls = await storeParseImages({
      userId: 'u1',
      images: undefined,
      upload,
    });

    expect(urls).toEqual([]);
    expect(upload).not.toHaveBeenCalled();
  });

  it('uploads the decoded bytes under the user and the media type', async () => {
    const upload = uploadReturning();

    await storeParseImages({ userId: 'u1', images: [image], upload });

    const call = uploadedWith(upload);
    expect(call.key).toMatch(/^parse\/u1\/[\w-]+\.jpg$/);
    expect(call.contentType).toBe('image/jpeg');
    expect(Buffer.from(call.body).toString()).toBe('hello');
  });

  it('names the file after the media type', async () => {
    const upload = uploadReturning();

    await storeParseImages({
      userId: 'u1',
      images: [{ mediaType: 'image/webp', base64: 'aGVsbG8=' }],
      upload,
    });

    expect(uploadedWith(upload).key).toMatch(/\.webp$/);
  });

  it('gives each photo its own key', async () => {
    const upload = uploadReturning();

    await storeParseImages({ userId: 'u1', images: [image, image], upload });

    expect(uploadedWith(upload, 0).key).not.toBe(uploadedWith(upload, 1).key);
  });

  it('returns the urls that object storage reports, in the order of the photos', async () => {
    const upload = vi.fn(async ({ contentType }: UploadArgs) =>
      contentType === 'image/png'
        ? 'https://cdn.test/a.png'
        : 'https://cdn.test/b.jpg'
    );

    const urls = await storeParseImages({
      userId: 'u1',
      images: [{ mediaType: 'image/png', base64: 'aGVsbG8=' }, image],
      upload,
    });

    expect(urls).toEqual(['https://cdn.test/a.png', 'https://cdn.test/b.jpg']);
  });

  it('leaves out a failed upload rather than failing the parse', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const upload = vi.fn(async ({ contentType }: UploadArgs) => {
      if (contentType === 'image/png') {
        throw new Error('Object storage is not configured: R2_BUCKET');
      }
      return 'https://cdn.test/b.jpg';
    });

    const urls = await storeParseImages({
      userId: 'u1',
      images: [{ mediaType: 'image/png', base64: 'aGVsbG8=' }, image],
      upload,
    });

    expect(urls).toEqual(['https://cdn.test/b.jpg']);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});
