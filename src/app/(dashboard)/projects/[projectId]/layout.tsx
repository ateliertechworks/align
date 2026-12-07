import Link from 'next/link';
import type { ReactNode } from 'react';
import { EditProjectButton } from '@/components/projects/project-buttons';
import { Steps } from '@/components/projects/steps';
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
      <div className="row sp">
        <div className="min-w-0"><Link className="sm link inline-block py-1" href="/projects">All projects</Link><div className="row"><h1>{p.title}</h1><StatusBadge status={p.status} archived={p.archived} /></div><div className="text-mut">{p.clientName} · updated {formatDate(p.updatedAt)}</div></div>
        <div className="row"><WorkspaceTabs projectId={p.id} /><EditProjectButton project={p}>Edit project</EditProjectButton></div>
      </div>
      <Steps steps={p.steps} />
      {children}
    </>
  );
}
