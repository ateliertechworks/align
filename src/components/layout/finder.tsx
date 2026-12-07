'use client';
import { Folder, LayoutDashboard, MessageCircle, Search, Settings, Sparkles, Users } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

export interface FinderItem { id: string; title: string; client: string }
const PAGES = [
  ['/dashboard', 'Dashboard', LayoutDashboard], ['/projects', 'My Projects', Folder], ['/feedback', 'Pending Feedback', MessageCircle], ['/clients', 'Clients', Users], ['/settings', 'Settings', Settings], ['/try', 'Instant check', Sparkles],
] as const;

/** Jump to any project, client or page. */
export function Finder({ projects, onClose }: { projects: FinderItem[]; onClose: () => void }) {
  const router = useRouter(), ref = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState(''), [at, setAt] = useState(0);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); return () => d?.close(); }, []);
  const all = [
    ...projects.map((p) => ({ href: `/projects/${p.id}/analyzer`, title: p.title, note: p.client, Icon: Folder })),
    ...PAGES.map(([href, title, Icon]) => ({ href, title, note: 'Page', Icon })),
  ];
  const hits = all.filter((x) => `${x.title} ${x.note}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 12);
  const go = (href?: string) => { if (href) { onClose(); router.push(href); } };
  return (
    <dialog ref={ref} className="finder" aria-label="Search" onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div><Search size={19} aria-hidden /><input autoFocus role="combobox" aria-expanded aria-controls="finder-list" aria-activedescendant={hits[at] ? `hit-${at}` : undefined} aria-label="Search projects, clients and pages" placeholder="Search projects, clients and pages" value={q}
        onChange={(e) => { setQ(e.target.value); setAt(0); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAt((i) => (i + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % Math.max(1, hits.length)); }
          else if (e.key === 'Enter') go(hits[at]?.href);
        }} /><kbd>Esc</kbd></div>
      <ul id="finder-list" role="listbox" aria-label="Results">
        {hits.map(({ href, title, note, Icon }, i) => <li key={href} id={`hit-${i}`} role="option" aria-selected={i === at} onMouseMove={() => setAt(i)} onClick={() => go(href)}><Icon size={18} aria-hidden /><b className="grow truncate">{title}</b><span className="sm text-mut">{note}</span></li>)}
        {!hits.length && <li role="presentation" className="text-mut">Nothing found.</li>}
      </ul>
    </dialog>
  );
}
