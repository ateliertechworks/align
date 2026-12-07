import { AlignField } from '@/components/landing/field';
import { SiteHeader } from '@/components/landing/site-header';
import { Workbench } from '@/components/landing/workbench';
import { OfflineNote } from '@/components/pwa/offline-note';
import '../site.css';

export const metadata = { title: 'Instant check' };
export const dynamic = 'force-static';

/** Static on purpose: the service worker keeps it, so it opens without a connection. */
export default function TryPage() {
  return <main className="site try"><AlignField /><SiteHeader /><div className="try-title"><h1>Instant check</h1><OfflineNote /></div><Workbench /></main>;
}
