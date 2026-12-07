import { ProjectTable } from '@/components/projects/project-table';
import { Empty } from '@/components/ui/basics';
import { pageUser } from '@/lib/auth/session';
import { toRow } from '@/services/projects';
import { projectsOf } from '@/services/repo';

export const metadata = { title: 'Completed Projects' };

export default async function CompletedPage() {
  const rows = (await projectsOf(await pageUser('DEVELOPER'))).filter((p) => p.status === 'COMPLETED').map(toRow);
  return (
    <>
      <h1>Completed Projects</h1>
      <section className="card tint bg-t-sky fill">
        {rows.length ? <ProjectTable rows={rows} approval /> : <Empty title="No completed projects yet">A project completes once the client approves it.</Empty>}
      </section>
    </>
  );
}
