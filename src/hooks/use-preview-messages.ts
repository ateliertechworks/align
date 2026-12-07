'use client';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { parseSiteMessage } from '@/lib/review/messages';

export interface PagePos { path: string; scrollY: number }

/** Talks to the review script inside the preview. Accepts messages only from that frame and that origin. */
export function usePreviewMessages(frame: RefObject<HTMLIFrameElement | null>, siteUrl: string, onDetected: () => void) {
  const origin = new URL(siteUrl).origin;
  const [pos, setPos] = useState<PagePos | null>(null);
  const [otherOrigin, setOtherOrigin] = useState<string | null>(null);
  const live = useRef<{ detected: boolean; pos: PagePos | null; nextId: number; waiting: Map<number, (img: string | null) => void> }>(
    { detected: false, pos: null, nextId: 1, waiting: new Map() });
  const detectedCb = useRef(onDetected);
  useEffect(() => { detectedCb.current = onDetected; });

  const post = useCallback((m: Record<string, unknown>) => frame.current?.contentWindow?.postMessage({ pw: 2, ...m }, origin), [frame, origin]);

  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (!frame.current || e.source !== frame.current.contentWindow) return;
      const m = parseSiteMessage(e.data);
      if (!m) return;
      if (e.origin !== origin) {
        if (m.kind === 'hello') setOtherOrigin(e.origin);
        return;
      }
      const l = live.current;
      if (m.kind === 'hello') post({ cmd: 'hi' });
      else if (m.kind === 'shot') {
        l.waiting.get(m.id)?.(m.image);
        l.waiting.delete(m.id);
      } else {
        l.pos = { path: m.path, scrollY: m.scrollY };
        setPos(l.pos);
        setOtherOrigin(null);
        if (!l.detected) {
          l.detected = true;
          detectedCb.current();
        }
      }
    };
    addEventListener('message', on);
    return () => removeEventListener('message', on);
  }, [frame, origin, post]);

  /** Repeats the handshake after each page load, in case the first one was missed. */
  const loaded = useCallback(() => post({ cmd: 'hi' }), [post]);
  const getPos = useCallback(() => live.current.pos, []);

  const requestShot = useCallback(() => new Promise<string | null>((resolve) => {
    const l = live.current;
    if (!l.pos) return resolve(null);
    const id = l.nextId++;
    l.waiting.set(id, resolve);
    setTimeout(() => {
      l.waiting.delete(id);
      resolve(null);
    }, 15_000);
    post({ cmd: 'shot', id });
  }), [post]);

  return { pos, otherOrigin, post, loaded, getPos, requestShot };
}
