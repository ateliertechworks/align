import Link from 'next/link';
import { NewProjectButton } from '@/components/projects/project-buttons';
import { ProjectCards } from '@/components/projects/project-cards';
import { ProjectFilters } from '@/components/projects/project-filters';
import { STEP_LABELS } from '@/components/projects/steps';
import { Banner } from '@/components/ui/banner';
import { Empty } from '@/components/ui/basics';
import { pageUser } from '@/lib/auth/session';
import { STATUS_LABEL } from '@/lib/config';
import { cx } from '@/lib/utils';
import { filterProjects, toRow } from '@/services/projects';
import { projectsOf } from '@/services/repo';

export const metadata = { title: 'My Projects' };
type Search = Record<'q' | 'status' | 'client' | 'step', string | string[] | undefined>;

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const all = await projectsOf(await pageUser('DEVELOPER')), s = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');
  const q = one(s.q), status = one(s.status), client = one(s.client), step = one(s.step);
  const rows = filterProjects(all, { q, status, client, step }).map(toRow);
  const tabs = [['', 'All'], ...Object.entries(STATUS_LABEL), ['ARCHIVED', 'Archived']] as [string, string][];
  const extra = client || step ? [client && all.find((p) => p.clientEmail === client)?.clientName, STEP_LABELS.find(([k]) => k === step)?.[1]].filter(Boolean).join(', ') : '';
  return (
    <>
      <Banner title="My Projects" action={<NewProjectButton />}><p className="text-mut">From first message to final approval.</p></Banner>
      <div className="row">
        <nav className="pills" aria-label="Status">{tabs.map(([k, label]) => <Link key={k} href={k ? `/projects?status=${k}` : '/projects'} className={cx(status === k && 'on')} aria-current={status === k ? 'page' : undefined}>{label} <small>{filterProjects(all, { status: k }).length}</small></Link>)}</nav>
        <ProjectFilters q={q} />
        {extra && <Link className="btn g" href="/projects">Clear filter: {extra}</Link>}
      </div>
      {rows.length ? <ProjectCards rows={rows} manage /> : <section className="card fill"><Empty title="No projects found">Try another search or create a new project.</Empty></section>}
    </>
  );
}
