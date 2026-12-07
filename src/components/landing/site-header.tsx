import Link from 'next/link';
import { InstallButton } from '@/components/pwa/install';
import { Logo } from '@/components/shared/logo';

export const SiteHeader = ({ links }: { links?: boolean }) => (
  <header className="site-top">
    <Link href="/" aria-label="Start page"><Logo /></Link>
    {links && <nav aria-label="On this page">{[['#try', 'Try it'], ['#how', 'How it works'], ['#features', 'Features'], ['#demo', 'Demo'], ['#questions', 'Questions']].map(([h, t]) => <a key={h} href={h}>{t}</a>)}</nav>}
    <div className="row flex-nowrap"><InstallButton /><Link className="btn hi s" href="/sign-in">Sign in</Link></div>
  </header>
);
