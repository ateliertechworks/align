import { PanelsTopLeft } from 'lucide-react';
import Link from 'next/link';
import { PrototypeMaker } from '@/components/review/prototype-maker';
import type { PrototypeStyle } from '@/lib/prototype/spec';

/** What the client currently sees: the prototype, or the address of a real website. */
export interface SiteInfo { url: string; style: PrototypeStyle | null; revision: number }

export function PrototypeCard({ projectId, site, disabled, before }: { projectId: string; site: SiteInfo | null; disabled: boolean; before: () => Promise<boolean> }) {
  const own = site?.style ? site.url : null;
  return (
    <section className="card">
      <div className="row mb-2 min-h-[54px]"><h2><PanelsTopLeft size={20} aria-hidden />Prototype</h2></div>
      <div className="col stack gap-3">
        <div className="mini">
          {own ? <iframe key={site!.revision} src={own} title="Prototype preview" tabIndex={-1} loading="lazy" sandbox="" /> : (
            <svg viewBox="0 0 280 252" aria-hidden><g fill="none" stroke="#a08e70" strokeWidth="2" strokeDasharray="6 6"><rect x="20" y="20" width="240" height="212" rx="12" /><path d="M20 48h240M20 142h240" /><rect x="150" y="62" width="94" height="64" rx="8" /><path d="M36 76h84M36 94h60M36 116h44" /><rect x="36" y="158" width="60" height="58" rx="8" /><rect x="110" y="158" width="60" height="58" rx="8" /><rect x="184" y="158" width="60" height="58" rx="8" /></g></svg>
          )}
        </div>
        <p className="sm text-mut">{own ? 'Made from the brief. Update it after changes.' : site ? `Your client reviews ${site.url}. A prototype would replace it.` : 'One click turns the brief into a clickable website. It contains only what the brief says.'}</p>
        <PrototypeMaker projectId={projectId} current={site?.style ?? undefined} disabled={disabled} before={before} then={`/projects/${projectId}/review`} />
        {site && <Link className="btn g" href={`/projects/${projectId}/review`}>View and share</Link>}
      </div>
    </section>
  );
}
