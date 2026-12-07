'use client';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { cx } from '@/lib/utils';

/** Holds the animations inside it at their first frame until it scrolls into view. */
export function Reveal({ children, className, plain, delay = 0 }: { children: ReactNode; className?: string; plain?: boolean; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [wait, setWait] = useState(true);
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { setWait(false); o.disconnect(); } }, { rootMargin: '0px 0px -12% 0px' });
    if (ref.current) o.observe(ref.current);
    return () => o.disconnect();
  }, []);
  return <div ref={ref} className={cx(!plain && 'reveal', wait && 'wait', className)} style={{ '--d': `${delay}ms` } as CSSProperties}>{children}</div>;
}
