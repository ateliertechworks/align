'use client';
import { Check, Folder, House, LogOut, Menu, MessageCircle, Settings, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { signOutAction } from '@/app/actions/auth';
import { TemporaryNote } from '@/components/ui/basics';
import { APP_NAME } from '@/lib/config';
import { cx } from '@/lib/utils';

const NAV = [
  ['/dashboard', 'Dashboard', House], ['/projects', 'My Projects', Folder], ['/clients', 'Clients', Users],
  ['/feedback', 'Pending Feedback', MessageCircle], ['/completed', 'Completed Projects', Check], ['/settings', 'Settings', Settings],
] as const;

export function AppShell({ name, pending, temporary, children }: { name: string; pending: number; temporary: boolean; children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [open]);
  return (
    <div className="shell">
      <div className="top">
        <button className="btn g s icon" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(true)}><Menu size={18} aria-hidden /></button>
        <b>{APP_NAME}</b>
      </div>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <nav className={cx('side', open && 'open')} aria-label="Main">
        <b className="px-2.5 py-2 text-[15px]">{APP_NAME}</b>
        {NAV.map(([href, label, Icon]) => {
          const on = path === href || path.startsWith(`${href}/`);
          return (
            <Link key={href} href={href} className={cx('nav', on && 'on')} aria-current={on ? 'page' : undefined} onClick={() => setOpen(false)}>
              <Icon size={16} aria-hidden /><span className="grow">{label}</span>{href === '/feedback' && pending > 0 && <span className="count">{pending}</span>}
            </Link>
          );
        })}
        <div className="grow" />
        <div className="me">
          <div className="sm px-2.5 pt-1.5 break-words"><b>{name}</b><br />Developer</div>
          <form action={() => signOutAction()}><button className="nav"><LogOut size={16} aria-hidden /> Sign out</button></form>
        </div>
      </nav>
      <main className="main">{temporary && <TemporaryNote />}{children}</main>
    </div>
  );
}
