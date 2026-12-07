'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { STATUS_LABEL } from '@/lib/config';

export function ProjectFilters({ q, status }: { q: string; status: string }) {
  const router = useRouter(), path = usePathname(), params = useSearchParams();
  const [text, setText] = useState(q);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const set = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    router.replace(`${path}?${p}`, { scroll: false });
  };
  return (
    <>
      <div className="grow min-w-[180px]">
        <input type="search" placeholder="Search by title or client" aria-label="Search projects" value={text}
          onChange={(e) => {
            const v = e.target.value;
            setText(v);
            clearTimeout(timer.current);
            timer.current = setTimeout(() => set('q', v), 250);
          }} />
      </div>
      <div><select aria-label="Status" value={status} onChange={(e) => set('status', e.target.value)}>
        <option value="">All statuses</option>
        {Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        <option value="ARCHIVED">Archived</option>
      </select></div>
    </>
  );
}
