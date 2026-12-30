import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { APP_NAME } from '@workspace/shared/constants';
import { maxParseImageBase64Length } from '@workspace/shared/schemas/parse';

/** The longest side, in pixels, of a photo that a parse sends. */
export const maxParsePhotoSide = 1536;

/** The JPEG quality of a photo that a parse sends, from 0 to 1. */
const parsePhotoQuality = 0.7;

/** The shortest side, in pixels, of the photo that an entry keeps. */
export const entryPhotoSide = 128;

/** A photo that is ready to go with a parse. */
export interface ParsePhoto {
  /** A local JPEG of the resized photo. The parse sends this file. */
  uri: string;
  /** A JPEG of the photo, base64, with the shortest side `entryPhotoSide`. */
  entryPhotoBase64: string;
}

/**
 * The resize that brings the longest side down to `maxParsePhotoSide`, or
 * undefined when the photo is already small enough.
 */
export function parsePhotoResize(size: {
  width: number;
  height: number;
}): { width: number } | { height: number } | undefined {
  if (Math.max(size.width, size.height) <= maxParsePhotoSide) return undefined;
  return size.width >= size.height
    ? { width: maxParsePhotoSide }
    : { height: maxParsePhotoSide };
}

/**
 * The resize that brings the shortest side down to `entryPhotoSide`, or
 * undefined when the photo is already small enough.
 */
export function entryPhotoResize(size: {
  width: number;
  height: number;
}): { width: number } | { height: number } | undefined {
  if (Math.min(size.width, size.height) <= entryPhotoSide) return undefined;
  return size.width <= size.height
    ? { width: entryPhotoSide }
    : { height: entryPhotoSide };
}

/**
 * Opens the photo library and returns the chosen photos, in the order that the
 * user chose them, resized and encoded for a parse. The user can choose at
 * most `limit` photos. Returns an empty list when the user cancels.
 */
export async function pickParsePhotos(limit: number): Promise<ParsePhoto[]> {
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 1,
    allowsMultipleSelection: true,
    selectionLimit: limit,
    orderedSelection: true,
  });
  if (picked.canceled) return [];

  const assets = picked.assets.slice(0, limit);
  return await Promise.all(assets.map(encodeParsePhoto));
}

/**
 * Opens the camera and returns the photo that the user takes, resized and
 * encoded for a parse. Returns null when the user cancels. Throws when the
 * user does not give access to the camera.
 */
export async function takeParsePhoto(): Promise<ParsePhoto | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new Error(
      `${APP_NAME} needs the camera to take a photo. Allow it in Settings.`
    );
  }

  const taken = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    quality: 1,
  });
  const asset = taken.canceled ? undefined : taken.assets[0];
  if (!asset) return null;

  return await encodeParsePhoto(asset);
}

async function encodeParsePhoto(
  asset: ImagePicker.ImagePickerAsset
): Promise<ParsePhoto> {
  const saved = await saveJpeg(asset.uri, parsePhotoResize(asset), false);
  if (base64LengthOf(new File(saved.uri).size) > maxParseImageBase64Length) {
    throw new Error('That photo is too large. Choose a smaller one.');
  }
  const entryPhoto = await saveJpeg(saved.uri, entryPhotoResize(saved), true);
  if (!entryPhoto.base64) throw new Error('The photo could not be read.');

  return { uri: saved.uri, entryPhotoBase64: entryPhoto.base64 };
}

/** The length of the base64 text of a file with `bytes` bytes. */
function base64LengthOf(bytes: number): number {
  return Math.ceil(bytes / 3) * 4;
}

async function saveJpeg(
  uri: string,
  resize: { width: number } | { height: number } | undefined,
  base64: boolean
) {
  const context = ImageManipulator.manipulate(uri);
  if (resize) context.resize(resize);

  const rendered = await context.renderAsync();
  return await rendered.saveAsync({
    format: SaveFormat.JPEG,
    compress: parsePhotoQuality,
    base64,
  });
}

/** The folder of the photos that the pending entries use. */
function pendingPhotoDirectory(): Directory {
  return new Directory(Paths.document, 'pending-entry-photos');
}

/**
 * Moves the photo file to the folder of the pending entries, where the OS does
 * not delete it. Returns the photo with its new uri. Throws when the move fails.
 */
export function moveToPendingPhotos(photo: ParsePhoto): ParsePhoto {
  const directory = pendingPhotoDirectory();
  const file = new File(photo.uri);
  if (new File(directory, file.name).exists) return photo;
  if (!directory.exists) directory.create({ intermediates: true });

  file.moveSync(directory);
  return { ...photo, uri: file.uri };
}

/**
 * Deletes each file in the folder of the pending entries that is not the file
 * of a photo in `used`. Files match by name.
 */
export function deleteUnusedPendingPhotos(used: ParsePhoto[]) {
  const directory = pendingPhotoDirectory();
  if (!directory.exists) return;
  const usedNames = new Set(used.map(photo => new File(photo.uri).name));
  for (const item of directory.list()) {
    if (item instanceof File && !usedNames.has(item.name)) item.delete();
  }
}

/**
 * Writes the small version of a parse photo to the app's documents, so the
 * entry can show it later. Returns the uri of the file. Throws when the write
 * fails, and then leaves no file.
 */
export function keepParsePhoto(photo: ParsePhoto): string {
  return writeEntryPhoto(new File(photo.uri).name, photo.entryPhotoBase64);
}

/**
 * Writes a base64 JPEG to the folder of the entry photos. Returns the uri of
 * the file. Throws when the write fails, and then leaves no file.
 */
export function writeEntryPhoto(name: string, base64: string): string {
  const directory = new Directory(Paths.document, 'entry-photos');
  if (!directory.exists) directory.create({ intermediates: true });

  const file = new File(directory, name);
  try {
    file.writeSync(base64, { encoding: 'base64' });
  } catch (error) {
    if (file.exists) file.delete();
    throw error;
  }
  return file.uri;
}

/**
 * Reads the photo of an entry as a base64 JPEG. The result is smaller than the
 * photo when its shortest side is above `entryPhotoSide`. The file does not
 * change.
 * Throws when the file is missing or is not a photo.
 */
export async function readEntryPhoto(uri: string): Promise<string> {
  const image = await ImageManipulator.manipulate(uri).renderAsync();
  const resize = entryPhotoResize(image);
  image.release();
  if (!resize) return await new File(uri).base64();

  const small = await saveJpeg(uri, resize, true);
  new File(small.uri).delete();
  if (!small.base64) throw new Error('The photo could not be read.');
  return small.base64;
}
