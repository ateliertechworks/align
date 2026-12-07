import type { Mark } from '@/types';

export interface Rect { left: number; top: number; width: number; height: number }

/** Scroll position that puts the middle of the mark in the middle of a viewport of this height. */
export const centredScroll = (m: Mark, viewH: number) => Math.max(0, Math.round(m.top + m.height / 2 - viewH / 2));

/** The part of the page that is cut out around a mark: full width, with some surroundings. */
export function cropAround(mark: Rect, viewW: number, top: number, bottom: number) {
  const height = Math.min(bottom - top, Math.max(viewW < 600 ? viewW * 1.4 : viewW * 0.6, mark.height + viewW * 0.1));
  const start = Math.min(Math.max(top, mark.top + mark.height / 2 - height / 2), bottom - height);
  return { top: start, height };
}

/** A mark of a comfortable size around a tapped point, kept inside the photo. */
export function markAt(x: number, y: number, viewW: number, top: number, bottom: number): Rect {
  const width = viewW < 600 ? viewW * 0.36 : viewW * 0.18, height = Math.min(width * 0.62, bottom - top);
  return { left: clamp(x - width / 2, 0, viewW - width), top: clamp(y - height / 2, top, bottom - height), width, height };
}
export const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), Math.max(min, max));
export const howFar = (m: Mark) => Math.min(100, Math.max(0, Math.round(((m.top + m.height / 2) / Math.max(1, m.pageH)) * 100)));
