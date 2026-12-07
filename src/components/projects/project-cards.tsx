import { MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { Avatar, ClarityRing, percent, StatusBadge } from '@/components/ui/basics';
import { cx, formatDate } from '@/lib/utils';
import type { ProjectRow } from '@/services/projects';
import { ArchiveButton, EditProjectButton } from './project-buttons';
import { STEP_LABELS } from './steps';

export const ProjectCards = ({ rows, manage }: { rows: ProjectRow[]; manage?: boolean }) => (
  <div className="cards">
    {rows.map((p) => {
      const next = STEP_LABELS.find(([k]) => !p.steps[k]), done = STEP_LABELS.filter(([k]) => p.steps[k]).length;
      return (
        <article key={p.id} className="card pcard">
          <div className="row sp"><span className="sm text-mut">{p.category}</span><StatusBadge status={p.status} archived={p.archived} /></div>
          <div className="row flex-nowrap items-start"><div className="grow"><h2>{p.title}</h2><span className="sm text-mut">Updated {formatDate(p.updatedAt)}</span></div>{p.clarity.total > 0 && <ClarityRing value={percent(p.clarity)} size={54} />}</div>
          <div><div className="row sp sm mb-1.5"><span>{next ? `Next: ${next[1]}` : 'All steps done'}</span><span className="text-mut">{done}/{STEP_LABELS.length}</span></div><div className="pips" aria-hidden>{STEP_LABELS.map(([k]) => <i key={k} className={cx(p.steps[k] && 'd')} />)}</div></div>
          <div className="foot row sp">
            <div className={cx('row min-w-0 flex-1 flex-nowrap', manage && 'basis-full')}><Avatar name={p.clientName} /><span className="sm grow truncate">{p.clientName}</span>{p.openChanges > 0 && <span className="badge b-warn inline-flex items-center gap-1" title="Open changes"><MessageCircle size={13} aria-hidden />{p.openChanges}<span className="sr-only"> open changes</span></span>}</div>
            <div className={cx('row gap-1.5', manage && 'w-full justify-end')}>{manage && <><EditProjectButton project={p} /><ArchiveButton project={p} /></>}<Link className="btn s" href={`/projects/${p.id}/analyzer`}>Open</Link></div>
          </div>
        </article>
      );
    })}
  </div>
);
