import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { AppError } from '@/utils/errors';
import { newId } from '@/utils/id';

/** Source images above this size are refused before any processing. */
export const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
/** Long side of stored food photos and of images sent to AI providers. */
export const STORED_MAX_SIDE = 1280;
export const AI_MAX_SIDE = 1280;
/** Long side of the stored profile picture (a 72 dp circle at most, on any density). */
export const AVATAR_MAX_SIDE = 512;

const photosDir = () => new Directory(Paths.document, 'photos');
/** The profile picture lives apart from food photos, so clearing those never takes it. */
const avatarDir = () => new Directory(Paths.document, 'avatar');

function ensureDir(dir: Directory): Directory {
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

const ensurePhotosDir = () => ensureDir(photosDir());

export function assertImageSize(uri: string): void {
  try {
    const f = new File(uri);
    const size = f.exists ? f.size : null;
    if (size != null && size > MAX_SOURCE_BYTES) throw new AppError('image_too_large');
  } catch (e) {
    if (e instanceof AppError) throw e;
  }
}

async function resized(uri: string, maxSide: number, compress: number, base64 = false) {
  assertImageSize(uri);
  try {
    const ctx = ImageManipulator.manipulate(uri);
    const probe = await ctx.renderAsync();
    const { width, height } = probe;
    if (Math.max(width, height) > maxSide) {
      if (width >= height) ctx.resize({ width: maxSide });
      else ctx.resize({ height: maxSide });
    }
    const ref = await ctx.renderAsync();
    return await ref.saveAsync({ compress, format: SaveFormat.JPEG, base64 });
  } catch (e) {
    if (e instanceof AppError) throw e;
    throw new AppError('image_unreadable', String(e), { cause: e });
  }
}

/** Compresses a photo and moves it into app storage; returns the permanent uri. */
export async function storePhoto(uri: string): Promise<string> {
  const out = await resized(uri, STORED_MAX_SIDE, 0.72);
  const dest = new File(ensurePhotosDir(), `${newId()}.jpg`);
  await new File(out.uri).move(dest);
  return dest.uri;
}

/**
 * Stores a new profile picture and removes the one it replaces. Returns the permanent uri,
 * unique per picture so no image cache can show the previous one.
 */
export async function storeAvatar(uri: string, previous?: string | null): Promise<string> {
  const out = await resized(uri, AVATAR_MAX_SIDE, 0.82);
  const dest = new File(ensureDir(avatarDir()), `${newId()}.jpg`);
  await new File(out.uri).move(dest);
  if (previous && previous !== dest.uri) deleteStoredFile(previous);
  return dest.uri;
}

/** Whether a stored image can still be read. Non-file uris are left to the image loader. */
export function isStoredImageReadable(uri: string): boolean {
  if (!uri.startsWith('file:')) return true;
  try {
    return new File(uri).exists;
  } catch {
    return false;
  }
}

/** JPEG base64 sized for AI upload (keeps requests small and fast). */
export async function imageForAi(uri: string): Promise<{ base64: string; mimeType: 'image/jpeg'; width: number; height: number }> {
  const out = await resized(uri, AI_MAX_SIDE, 0.8, true);
  if (!out.base64) throw new AppError('image_unreadable');
  return { base64: out.base64, mimeType: 'image/jpeg', width: out.width, height: out.height };
}

/** Deletes a file the app stored itself (food photos or the profile picture); anything else is left alone. */
function deleteStoredFile(uri: string): void {
  if (!uri.includes('/photos/') && !uri.includes('/avatar/')) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // already gone
  }
}

export function deletePhoto(uri: string | null | undefined): void {
  if (!uri || !uri.includes('/photos/')) return;
  deleteStoredFile(uri);
}

/**
 * Removes every stored food photo. Callers clear DB references separately. `keep` spares
 * files that are not food photos, such as a profile picture saved here by earlier versions.
 */
export function deleteAllPhotos(keep: (string | null | undefined)[] = []): number {
  const dir = photosDir();
  if (!dir.exists) return 0;
  // Compared by file name: the folder listing and the saved uri may spell the path differently.
  const kept = new Set(keep.filter((u): u is string => !!u && u.includes('/photos/')).map((u) => decodeURIComponent(u.split('/').pop() ?? '')));
  const items = dir.list();
  if (!items.some((item) => kept.has(item.name))) {
    dir.delete();
    return items.length;
  }
  let count = 0;
  for (const item of items) {
    if (kept.has(item.name)) continue;
    try {
      item.delete();
      count++;
    } catch {
      // already gone
    }
  }
  return count;
}

export function photosStorageBytes(): number {
  const dir = photosDir();
  if (!dir.exists) return 0;
  return dir.list().reduce((acc, item) => acc + (item instanceof File ? (item.size ?? 0) : 0), 0);
}
