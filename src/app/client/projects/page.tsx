import Link from 'next/link';
import { Empty, StatusBadge } from '@/components/ui/basics';
import { pageUser } from '@/lib/auth/session';
import { clientProjects } from '@/services/review';

export const metadata = { title: 'Your projects' };

export default async function ClientProjectsPage() {
  const list = await clientProjects(await pageUser('CLIENT'));
  return (
    <>
      <div><h1>Your projects</h1><p className="text-mut">Projects you have been invited to review.</p></div>
      <section className="card tint bg-t-sky fill gap-2">
        {list.length ? list.map((p) => (
          <div key={p.id} className="item row sp">
            <div className="min-w-0"><b>{p.title}</b><div className="sm text-mut">Developer: {p.developerName}</div></div>
            <div className="row"><StatusBadge status={p.status} /><Link className="btn s" href={`/client/projects/${p.id}`}>Open</Link></div>
          </div>
        )) : <Empty title="No projects yet">Open an invitation link from your developer to get started.</Empty>}
      </section>
    </>
  );
}
