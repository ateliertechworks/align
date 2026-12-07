'use client';
import { useEffect, useRef } from 'react';

const GAP = 36;
/** A field of loose strokes that fall into line around the pointer. Draws only while it is on screen. */
export function AlignField() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current, g = el?.getContext('2d');
    if (!el || !g) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, frame = 0, last = 0, seen = false, px = 0, py = 0, moved = -1e9, fx = 0, fy = 0;
    const draw = (t: number) => {
      const s = t / 1000, free = t - moved > 2500;
      // Without a pointer the calm spot wanders by itself.
      const tx = free ? w * (0.55 + 0.36 * Math.sin(s * 0.32)) : px, ty = free ? h * (0.45 + 0.34 * Math.sin(s * 0.47 + 1)) : py;
      fx += (tx - fx) * 0.07; fy += (ty - fy) * 0.07;
      g.clearRect(0, 0, w, h);
      g.lineCap = 'round';
      const reach = Math.min(340, w * 0.5);
      for (let y = GAP / 2; y < h; y += GAP) for (let x = GAP / 2; x < w; x += GAP) {
        const d = Math.hypot(x - fx, y - fy), n = Math.max(0, 1 - d / reach), pull = n * n * (3 - 2 * n);
        const loose = (Math.sin(x * 0.011 + s * 0.28) + Math.cos(y * 0.014 - s * 0.22) + Math.sin((x + y) * 0.006)) * 1.5;
        const a = loose * (1 - pull), len = 5 + pull * 8, c = Math.cos(a) * len, k = Math.sin(a) * len;
        g.strokeStyle = pull > 0.45 ? `rgba(229,170,53,${0.12 + pull * 0.48})` : `rgba(214,196,160,${0.13 + pull * 0.5})`;
        g.lineWidth = 2 + pull * 2;
        g.beginPath(); g.moveTo(x - c, y - k); g.lineTo(x + c, y + k); g.stroke();
      }
    };
    const loop = (t: number) => {
      frame = requestAnimationFrame(loop);
      if (t - last > 30) { last = t; draw(t); }
    };
    const size = () => {
      const r = el.getBoundingClientRect(), q = Math.min(2, devicePixelRatio);
      w = r.width; h = r.height; el.width = w * q; el.height = h * q; g.setTransform(q, 0, 0, q, 0, 0);
      fx ||= w * 0.7; fy ||= h * 0.4;
      draw(last);
    };
    const move = (e: PointerEvent) => { const r = el.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; moved = performance.now(); };
    const box = new ResizeObserver(size), view = new IntersectionObserver(([e]) => {
      if (still || !e || e.isIntersecting === seen) return;
      seen = e.isIntersecting;
      cancelAnimationFrame(frame);
      if (seen) frame = requestAnimationFrame(loop);
    });
    box.observe(el); view.observe(el);
    addEventListener('pointermove', move, { passive: true });
    return () => { cancelAnimationFrame(frame); box.disconnect(); view.disconnect(); removeEventListener('pointermove', move); };
  }, []);
  return <canvas ref={ref} className="field" aria-hidden />;
}
