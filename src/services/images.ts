import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { AppError } from '@/utils/errors';
import { newId } from '@/utils/id';

/** Source images above this size are refused before any processing. */
export const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
/** Long side of stored food photos and of images sent to AI providers. */
export const STORED_MAX_SIDE = 1280;
export const AI_MAX_SIDE = 1280;

const photosDir = () => new Directory(Paths.document, 'photos');

function ensurePhotosDir(): Directory {
  const dir = photosDir();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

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

/** JPEG base64 sized for AI upload (keeps requests small and fast). */
export async function imageForAi(uri: string): Promise<{ base64: string; mimeType: 'image/jpeg'; width: number; height: number }> {
  const out = await resized(uri, AI_MAX_SIDE, 0.8, true);
  if (!out.base64) throw new AppError('image_unreadable');
  return { base64: out.base64, mimeType: 'image/jpeg', width: out.width, height: out.height };
}

export function deletePhoto(uri: string | null | undefined): void {
  if (!uri || !uri.includes('/photos/')) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // already gone
  }
}

/** Removes every stored photo. Callers clear DB references separately. */
export function deleteAllPhotos(): number {
  const dir = photosDir();
  if (!dir.exists) return 0;
  const count = dir.list().length;
  dir.delete();
  return count;
}

export function photosStorageBytes(): number {
  const dir = photosDir();
  if (!dir.exists) return 0;
  return dir.list().reduce((acc, item) => acc + (item instanceof File ? (item.size ?? 0) : 0), 0);
}
