'use client';
import { Bell, CircleCheck, Folder, House, LayoutDashboard, LogOut, Menu, MessageCircle, Search, Settings, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { signOutAction } from '@/app/actions/auth';
import { InstallButton } from '@/components/pwa/install';
import { Logo } from '@/components/shared/logo';
import { Avatar, TemporaryNote } from '@/components/ui/basics';
import { cx } from '@/lib/utils';
import { Finder, type FinderItem } from './finder';

const NAV = [
  ['/dashboard', 'Dashboard', LayoutDashboard], ['/projects', 'My Projects', Folder], ['/feedback', 'Pending Feedback', MessageCircle],
  ['/clients', 'Clients', Users], ['/completed', 'Completed Projects', CircleCheck], ['/settings', 'Settings', Settings],
] as const;

export function AppShell({ name, pending, temporary, projects, children }: { name: string; pending: number; temporary: boolean; projects: FinderItem[]; children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false), [find, setFind] = useState(false);
  const isOn = (href: string) => path === href || path.startsWith(`${href}/`);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setFind((f) => !f); }
    };
    addEventListener('keydown', keys);
    return () => removeEventListener('keydown', keys);
  }, []);
  return (
    <div className="shell">
      <div className="top"><Logo /><button className="btn g s icon" aria-label="Search" onClick={() => setFind(true)}><Search size={18} aria-hidden /></button></div>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <nav className={cx('side', open && 'open')} aria-label="Main">
        <div className="brandbox"><Logo /></div>
        <div className="group">
          {NAV.map(([href, label, Icon]) => (
            <Link key={href} href={href} className={cx('nav', isOn(href) && 'on')} aria-current={isOn(href) ? 'page' : undefined} onClick={() => setOpen(false)}>
              <Icon aria-hidden /><span className="grow">{label}</span>{href === '/feedback' && pending > 0 && <span className="count">{pending}</span>}
            </Link>
          ))}
        </div>
        <div className="grow" />
        <div className="me">
          <div className="row flex-nowrap px-1 pt-1 pb-2"><Avatar name={name} /><div className="sm min-w-0 break-words"><b>{name}</b><br />Developer</div></div>
          <InstallButton nav />
          <form action={() => signOutAction()}><button className="nav"><LogOut aria-hidden /> Sign out</button></form>
        </div>
      </nav>
      <div className="page">
        <div className="bar-top">
          <button className="find" onClick={() => setFind(true)}><Search size={17} aria-hidden /><span className="grow truncate">Search projects, clients and pages</span><kbd>Ctrl K</kbd></button>
          <div className="grow" />
          <Link className="bell" href="/feedback" aria-label={`Notifications, ${pending} waiting`}><Bell size={19} aria-hidden />{pending > 0 && <em>{pending}</em>}</Link>
          <Avatar name={name} />
        </div>
        <main className="main">{temporary && <TemporaryNote />}{children}</main>
      </div>
      <nav className="thumb" aria-label="Quick">
        {([['/dashboard', 'Home', House], ['/projects', 'Projects', Folder], ['/feedback', 'Feedback', MessageCircle]] as const).map(([href, label, Icon]) => (
          <Link key={href} href={href} className={cx(isOn(href) && 'on')} aria-current={isOn(href) ? 'page' : undefined}><Icon size={20} aria-hidden />{label}{href === '/feedback' && pending > 0 && <em>{pending}</em>}</Link>
        ))}
        <button aria-label="Menu" aria-expanded={open} onClick={() => setOpen(true)}><Menu size={20} aria-hidden />More</button>
      </nav>
      {find && <Finder projects={projects} onClose={() => setFind(false)} />}
    </div>
  );
}
