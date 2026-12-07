import Link from 'next/link';
import { NewProjectButton } from '@/components/projects/project-buttons';
import { ProjectFilters } from '@/components/projects/project-filters';
import { ProjectTable } from '@/components/projects/project-table';
import { Empty } from '@/components/ui/basics';
import { pageUser } from '@/lib/auth/session';
import { listProjects, toRow } from '@/services/projects';

export const metadata = { title: 'My Projects' };
type Search = Record<'q' | 'status' | 'client', string | string[] | undefined>;

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await pageUser('DEVELOPER');
  const s = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');
  const q = one(s.q), status = one(s.status), client = one(s.client);
  const rows = (await listProjects(user, { q, status, client })).map(toRow);
  return (
    <>
      <div className="row sp"><h1>My Projects</h1><NewProjectButton /></div>
      <div className="row">
        <ProjectFilters q={q} status={status} />
        {client && <Link className="btn g" href="/projects">Clear client filter</Link>}
      </div>
      <section className="card tint bg-t-sky fill">
        {rows.length ? <ProjectTable rows={rows} manage /> : <Empty title="No projects found">Try another search or create a new project.</Empty>}
      </section>
    </>
  );
}
