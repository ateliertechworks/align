'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** Keeps developer and client in step: refreshes server data on focus and every 20 seconds. */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const go = () => document.visibilityState === 'visible' && router.refresh();
    const t = setInterval(go, 20_000);
    document.addEventListener('visibilitychange', go);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', go);
    };
  }, [router]);
  return null;
}
