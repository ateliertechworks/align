import { ProjectTable } from '@/components/projects/project-table';
import { Banner } from '@/components/ui/banner';
import { Empty } from '@/components/ui/basics';
import { pageUser } from '@/lib/auth/session';
import { toRow } from '@/services/projects';
import { projectsOf } from '@/services/repo';

export const metadata = { title: 'Completed Projects' };

export default async function CompletedPage() {
  const rows = (await projectsOf(await pageUser('DEVELOPER'))).filter((p) => p.status === 'COMPLETED').map(toRow);
  return (
    <>
      <Banner title="Completed Projects"><p className="text-mut">Approved by the client, with name and date.</p></Banner>
      <section className="card fill">
        {rows.length ? <ProjectTable rows={rows} approval /> : <Empty title="No completed projects yet">A project completes once the client approves it.</Empty>}
      </section>
    </>
  );
}
