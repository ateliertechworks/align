'use client';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { Photo } from '@/lib/review/annotate';
import { clamp, markAt, type Rect } from '@/lib/review/geometry';
import { cx } from '@/lib/utils';
import type { MarkShape } from '@/types';

type Drag = { kind: 'draw' | 'move' | 'size'; x: number; y: number; from: Rect | null; moved: boolean };
const MIN = 16;

/**
 * Mark one area on a photo of the page.
 * Finger: scroll as usual, tap to place the mark, drag it to move, drag its corner to resize. Mouse: drag to draw, or click.
 */
export function PhotoMarker({ photo, shape, rect, startAt, onChange }: {
  photo: Photo; shape: MarkShape; rect: Rect | null; startAt: number; onChange: (r: Rect) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null), sheet = useRef<HTMLDivElement>(null), drag = useRef<Drag | null>(null), justDragged = useRef(false);
  const [live, setLive] = useState<Rect | null>(null);
  const { viewW, top, bottom } = photo, H = bottom - top, shown = live ?? rect;

  useEffect(() => {
    const s = scroller.current;
    if (s) s.scrollTop = ((startAt - top) / H) * s.scrollHeight;
  }, [photo, startAt, top, H]);

  const point = (e: { clientX: number; clientY: number }) => {
    const b = sheet.current!.getBoundingClientRect();
    return { x: clamp(((e.clientX - b.left) / b.width) * viewW, 0, viewW), y: clamp(top + ((e.clientY - b.top) / b.height) * H, top, bottom) };
  };
  const down = (kind: Drag['kind'], e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || (kind === 'draw' && e.pointerType === 'touch')) return; // A finger on the photo scrolls it
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    justDragged.current = false;
    drag.current = { kind, ...point(e), from: rect, moved: false };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const p = point(e), dx = p.x - d.x, dy = p.y - d.y;
    if (!d.moved && Math.hypot(dx, dy) * (sheet.current!.clientWidth / viewW) < 5) return;
    d.moved = true;
    if (d.kind === 'draw') setLive({ left: Math.min(d.x, p.x), top: Math.min(d.y, p.y), width: Math.abs(dx), height: Math.abs(dy) });
    else if (d.from && d.kind === 'move') setLive({ ...d.from, left: clamp(d.from.left + dx, 0, viewW - d.from.width), top: clamp(d.from.top + dy, top, bottom - d.from.height) });
    else if (d.from) setLive({ ...d.from, width: clamp(d.from.width + dx, MIN, viewW - d.from.left), height: clamp(d.from.height + dy, MIN, bottom - d.from.top) });
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.moved && live && live.width >= MIN / 2 && live.height >= MIN / 2) {
      justDragged.current = true;
      onChange(live);
    }
    setLive(null);
  };
  const handlers = { onPointerMove: move, onPointerUp: up, onPointerCancel: () => { drag.current = null; setLive(null); } };

  return (
    <div ref={scroller} className="photo" data-testid="photo">
      <div ref={sheet} className="sheet" style={{ aspectRatio: `${viewW} / ${H}`, maxWidth: viewW < 600 ? viewW : undefined }} onPointerDown={(e) => down('draw', e)} {...handlers}
        onClick={(e) => {
          if (justDragged.current) justDragged.current = false;
          else if (e.target === e.currentTarget || e.target instanceof HTMLImageElement) {
            const p = point(e);
            onChange(markAt(p.x, p.y, viewW, top, bottom));
          }
        }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- local blob */}
        <img src={photo.image.src} alt="Photo of the page" draggable={false} />
        {shown && (
          <div className={cx('mk edit', shape === 'CIRCLE' && 'c')} data-testid="draft-mark" onPointerDown={(e) => down('move', e)} {...handlers}
            style={{ left: `${(shown.left / viewW) * 100}%`, top: `${((shown.top - top) / H) * 100}%`, width: `${(shown.width / viewW) * 100}%`, height: `${(shown.height / H) * 100}%` }}>
            <span className="grip" data-testid="grip" onPointerDown={(e) => down('size', e)} />
          </div>
        )}
      </div>
    </div>
  );
}
