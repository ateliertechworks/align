import { Award, CircleCheck, Clock, Folder } from 'lucide-react';
import Link from 'next/link';
import { PendingItem } from '@/components/projects/pending-item';
import { NewProjectButton } from '@/components/projects/project-buttons';
import { ProjectTable } from '@/components/projects/project-table';
import { Empty } from '@/components/ui/basics';
import { pageUser } from '@/lib/auth/session';
import { dashboard } from '@/services/projects';

export const metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  const user = await pageUser('DEVELOPER');
  const { stats: s, recent, pending } = await dashboard(user);
  const tiles = [['blue', 'Total projects', s.total, Folder], ['green', 'Active', s.active, CircleCheck], ['orange', 'Awaiting feedback', s.awaiting, Clock], ['purple', 'Completed', s.completed, Award]] as const;
  return (
    <>
      <div className="row sp">
        <div><h1>Welcome back, {user.name.split(' ')[0]}</h1><p className="text-mut">Here is where your projects stand today.</p></div>
        <NewProjectButton />
      </div>
      <div className="grid4">
        {tiles.map(([tone, label, n, Icon]) => <div key={label} className={`stat ${tone}`}><div><span>{label}</span><b>{n}</b></div><i><Icon size={22} aria-hidden /></i></div>)}
      </div>
      <div className="bento">
        <section className="card tint bg-t-sky">
          <h2 className="mb-2">Recent projects</h2>
          {recent.length ? <ProjectTable rows={recent} /> : <Empty title="No projects yet">Create your first project to get started.</Empty>}
        </section>
        <section className="card tint bg-t-peach gap-2">
          <h2>Pending feedback</h2>
          {pending.length ? pending.slice(0, 5).map((f) => <PendingItem key={f.id} f={f} />) : <Empty title="Nothing waiting">New client feedback will appear here.</Empty>}
          {pending.length > 5 && <Link className="btn g" href="/feedback">See all {pending.length}</Link>}
        </section>
      </div>
    </>
  );
}
