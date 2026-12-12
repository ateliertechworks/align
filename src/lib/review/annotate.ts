import type { Mark, MarkShape } from '@/types';
import { MAX_IMAGE_BYTES } from '../config';
import { clamp, cropAround, type Rect } from './geometry';

/** A picture of a page. `top` and `bottom` say which part of the page it shows, in CSS pixels. */
export interface Photo { image: HTMLImageElement; viewW: number; top: number; bottom: number }

export async function loadPhoto(src: string, viewW?: number, top = 0): Promise<Photo> {
  const image = new Image();
  image.src = src;
  await image.decode();
  const w = viewW ?? image.naturalWidth;
  return { image, viewW: w, top, bottom: top + Math.round((image.naturalHeight * w) / image.naturalWidth) };
}

/** Cuts out the area around the mark and draws the mark on it, unless `shape` is null. JPEG, at most 1280 px wide and 700 KB. */
export async function markedPicture(photo: Photo, mark: Rect, shape: MarkShape | null, number: number): Promise<Blob> {
  const part = cropAround(mark, photo.viewW, photo.top, photo.bottom), px = photo.image.naturalWidth / photo.viewW;
  for (const max of [1280, 1000, 720]) {
    const W = Math.min(max, photo.image.naturalWidth), k = W / photo.viewW, H = Math.max(1, Math.round(part.height * k));
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const c = canvas.getContext('2d');
    if (!c) break;
    c.fillStyle = '#fff';
    c.fillRect(0, 0, W, H);
    c.drawImage(photo.image, 0, (part.top - photo.top) * px, photo.image.naturalWidth, part.height * px, 0, 0, W, H);
    if (shape) drawMark(c, { left: mark.left * k, top: (mark.top - part.top) * k, width: mark.width * k, height: mark.height * k }, shape, W, H, number);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.8));
    if (blob && blob.size <= Math.min(MAX_IMAGE_BYTES, 700_000)) return blob;
  }
  throw new Error('Picture too large');
}

/**
 * The same area of the same page again, for the "after" photo. The new page may be shorter than the old one.
 * Nothing is drawn on it: a circle would cover the finished work, and the content may have moved.
 */
export function areaPicture(photo: Photo, mark: Mark): Promise<Blob> {
  const k = photo.viewW / mark.viewW, width = mark.width * k, height = Math.min(mark.height * k, photo.bottom - photo.top);
  return markedPicture(photo, { left: mark.left * k, top: clamp(mark.top * k, photo.top, photo.bottom - height), width, height }, null, 0);
}

/** A picture the developer chose, made small enough to store. JPEG, at most 1280 px wide and 700 KB. */
export async function smallPicture(photo: Photo): Promise<Blob> {
  const { naturalWidth: w, naturalHeight: h } = photo.image;
  for (const [max, quality] of [[1280, 0.8], [1000, 0.7], [720, 0.6], [480, 0.5]] as const) {
    const k = Math.min(1, max / w, (max * 4) / h), canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * k));
    canvas.height = Math.max(1, Math.round(h * k));
    const c = canvas.getContext('2d');
    if (!c) break;
    c.fillStyle = '#fff';
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.drawImage(photo.image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', quality));
    if (blob && blob.size <= Math.min(MAX_IMAGE_BYTES, 700_000)) return blob;
  }
  throw new Error('Picture too large');
}

function drawMark(c: CanvasRenderingContext2D, m: Rect, shape: MarkShape, W: number, H: number, n: number) {
  const line = Math.max(4, W / 160), r = Math.max(13, W / 45);
  c.beginPath();
  if (shape === 'CIRCLE') c.ellipse(m.left + m.width / 2, m.top + m.height / 2, m.width / 2, m.height / 2, 0, 0, Math.PI * 2);
  else c.rect(m.left, m.top, m.width, m.height);
  c.fillStyle = 'rgba(229,72,77,.16)';
  c.fill();
  for (const [color, width] of [['#fff', line + 5], ['#e5484d', line]] as const) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  const x = Math.min(W - r - 3, Math.max(r + 3, m.left)), y = Math.min(H - r - 3, Math.max(r + 3, m.top));
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = '#e5484d';
  c.fill();
  c.strokeStyle = '#fff';
  c.lineWidth = 3;
  c.stroke();
  c.fillStyle = '#fff';
  c.font = `700 ${Math.round(r * 1.15)}px system-ui, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(String(n), x, y + 1);
}
