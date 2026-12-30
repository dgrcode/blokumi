import { nanoid } from 'nanoid';
import type { ParseImage } from '@workspace/shared/types/parse';
import { uploadObject } from '@/lib/r2';

const extensions: Record<ParseImage['mediaType'], string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

interface StoreParseImagesOptions {
  userId: string;
  images: ParseImage[] | undefined;
  upload?: typeof uploadObject;
}

/**
 * Puts the photos of one parse in object storage and returns their urls, in
 * the order of the photos.
 *
 * A photo whose upload fails has no url in the result, so the result can be
 * shorter than the list of photos. A parse is not abandoned because object
 * storage is unreachable, so the entry still reaches the log.
 *
 * That photo is then lost for the eval corpus: the device holds only a local
 * file reference, so nothing can fetch it later. The failure is reported to
 * the server console for that reason.
 */
export async function storeParseImages({
  userId,
  images = [],
  upload = uploadObject,
}: StoreParseImagesOptions): Promise<string[]> {
  const urls = await Promise.all(
    images.map(image => storeParseImage({ userId, image, upload }))
  );
  return urls.filter(url => url !== null);
}

async function storeParseImage({
  userId,
  image,
  upload,
}: {
  userId: string;
  image: ParseImage;
  upload: typeof uploadObject;
}): Promise<string | null> {
  const key = `parse/${userId}/${nanoid()}.${extensions[image.mediaType]}`;

  try {
    return await upload({
      key,
      body: Buffer.from(image.base64, 'base64'),
      contentType: image.mediaType,
    });
  } catch (cause) {
    console.error('[parse] the photo was not stored', {
      key,
      reason: cause instanceof Error ? cause.message : 'unknown error',
    });
    return null;
  }
}
