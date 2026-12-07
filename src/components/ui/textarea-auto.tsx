'use client';
import { useEffect, useRef, type ComponentProps } from 'react';
import { cx } from '@/lib/utils';

/** Grows with its content, so there are never inner scrollbars. `single` blocks line breaks. */
export function TextareaAuto({ single, className, onKeyDown, ...p }: ComponentProps<'textarea'> & { single?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = () => {
    const t = ref.current;
    if (!t) return;
    t.style.height = 'auto';
    t.style.height = `${t.scrollHeight + 2}px`;
  };
  useEffect(fit, [p.value]);
  useEffect(() => {
    const t = ref.current;
    if (!t) return;
    let width = 0;
    const ro = new ResizeObserver(() => {
      if (t.clientWidth !== width) {
        width = t.clientWidth;
        fit();
      }
    });
    ro.observe(t);
    return () => ro.disconnect();
  }, []);
  return (
    <textarea ref={ref} rows={1} {...p} className={cx('auto', className)}
      onKeyDown={(e) => { if (single && e.key === 'Enter') e.preventDefault(); onKeyDown?.(e); }} />
  );
}
