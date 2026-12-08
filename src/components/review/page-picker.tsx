'use client';
import { useState } from 'react';
import { isPagePath, pageName, samePage } from '@/lib/url/page-path';
import type { SitePage } from '@/types';

const OTHER = '::other';

/** Chooses which page of the website to look at. */
export function PagePicker({ pages, path, onPick, onType }: { pages: SitePage[]; path: string; onPick: (path: string) => void; /** An address typed by hand, which may not exist. */ onType: (path: string) => void }) {
  const [typing, setTyping] = useState(false);
  const known = pages.find((p) => samePage(p.path, path));
  if (typing) {
    return (
      <form className="grow flex gap-2" onSubmit={(e) => {
        e.preventDefault();
        const raw = String(new FormData(e.currentTarget).get('path')).trim(), p = raw.startsWith('/') ? raw : `/${raw}`;
        if (isPagePath(p)) onType(p);
        setTyping(false);
      }}>
        <input name="path" autoFocus placeholder="/about" aria-label="Page address" /><button className="btn s">Go</button>
      </form>
    );
  }
  return (
    <div className="grow min-w-[130px]">
      <select aria-label="Page" value={known?.path ?? path} onChange={(e) => (e.target.value === OTHER ? setTyping(true) : onPick(e.target.value))}>
        {pages.map((p) => <option key={p.path} value={p.path}>{p.label === p.path || pageName(p.path) !== p.path ? p.label : `${p.label} (${p.path})`}</option>)}
        {!known && <option value={path}>{pageName(path)}</option>}
        <option value={OTHER}>Other page…</option>
      </select>
    </div>
  );
}
