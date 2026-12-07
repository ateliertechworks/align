import { MAX_IMAGE_BYTES } from './config';
import { AppError } from './errors';

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.subarray(from, to));

/** Type is decided by the file's magic bytes. The type claimed by the browser is ignored. */
export function sniffImage(b: Uint8Array): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && ascii(b, 1, 8) === 'PNG\r\n\x1a\n') return 'image/png';
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export function validateImage(b: Uint8Array) {
  if (b.length > MAX_IMAGE_BYTES) throw new AppError('The picture is too large (max 1 MB).');
  const mimeType = sniffImage(b);
  if (!mimeType) throw new AppError('The picture must be a JPEG, PNG or WebP image.');
  return mimeType;
}
