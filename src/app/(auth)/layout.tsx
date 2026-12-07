import { CloudOff, Download, MousePointerClick, PanelsTopLeft, ScanText, Send, ShieldCheck } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from '@/components/shared/logo';
import table from '../../../public/art/table.jpg';
import '../site.css';

const POINTS = [[ScanText, 'Read the request', 'Confirmed, unclear and missing'], [Send, 'Ask what matters', 'Questions sorted by priority'], [PanelsTopLeft, 'Show a prototype', 'Made from the agreed brief'], [MousePointerClick, 'Mark and approve', 'Clients circle what to change']] as const;

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <div className="auth-art">
        <Image src={table} alt="" fill sizes="(max-width: 820px) 100vw, 50vw" preload />
        <Link href="/" aria-label="Start page"><Logo /></Link>
        <div className="auth-copy">
          <p className="auth-line">From a messy message to a website everyone <span className="under">agrees on<svg viewBox="0 0 300 14" preserveAspectRatio="none" aria-hidden><path pathLength={1} d="M4 10Q90 1 160 6t136-1" /></svg></span></p>
          <ul className="glasses">{POINTS.map(([Icon, t, d]) => <li key={t}><Icon size={24} aria-hidden /><div><b>{t}</b><span>{d}</span></div></li>)}</ul>
          <ul className="facts"><li><Download size={17} aria-hidden />Installable app</li><li><CloudOff size={17} aria-hidden />Offline check</li><li><ShieldCheck size={17} aria-hidden />Private client access</li></ul>
        </div>
      </div>
      <main className="auth-form"><div>{children}</div></main>
    </div>
  );
}
