import { isPagePath } from '../url/page-path';

export type SiteMessage = { kind: 'hello' } | { kind: 'page'; path: string; scrollY: number } | { kind: 'shot'; id: number; image: string | null };

/** Validates a message from the (untrusted) website. The caller checks event.source and event.origin. */
export function parseSiteMessage(data: unknown): SiteMessage | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  if (d.pw === 0) return { kind: 'hello' };
  if (d.pw === 1 && isPagePath(d.path)) {
    const sy = typeof d.sy === 'number' && Number.isFinite(d.sy) ? d.sy : 0;
    return { kind: 'page', path: d.path, scrollY: Math.min(100_000, Math.max(0, Math.round(sy))) };
  }
  if (d.pw === 3 && typeof d.id === 'number') {
    const ok = typeof d.img === 'string' && d.img.length < 12_000_000 && d.img.startsWith('data:image/jpeg;base64,');
    return { kind: 'shot', id: d.id, image: ok ? (d.img as string) : null };
  }
  return null;
}
