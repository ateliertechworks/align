import Link from 'next/link';
import type { ReactNode } from 'react';
import { EditProjectButton } from '@/components/projects/project-buttons';
import { WorkspaceTabs } from '@/components/projects/workspace-tabs';
import { StatusBadge } from '@/components/ui/basics';
import { orNotFound, pageUser } from '@/lib/auth/session';
import { formatDate } from '@/lib/utils';
import { projectRow } from '@/services/projects';

export default async function ProjectLayout({ children, params }: { children: ReactNode; params: Promise<{ projectId: string }> }) {
  const user = await pageUser('DEVELOPER');
  const p = await orNotFound(projectRow((await params).projectId, user));
  return (
    <>
      <div><Link className="btn g s" href="/projects">← All projects</Link></div>
      <div className="row sp">
        <div className="min-w-0"><h1>{p.title}</h1><div className="text-mut">{p.clientName} · updated {formatDate(p.updatedAt)}</div></div>
        <div className="row"><StatusBadge status={p.status} archived={p.archived} /><EditProjectButton project={p}>Edit project</EditProjectButton></div>
      </div>
      <WorkspaceTabs projectId={p.id} />
      {children}
    </>
  );
}
