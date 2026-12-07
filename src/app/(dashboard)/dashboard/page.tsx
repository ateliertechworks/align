import { ArrowRight, Award, CircleHelp, Clock, Folder, MessageCircle, PanelsTopLeft, ScanText, Send, ThumbsUp } from 'lucide-react';
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { PendingItem } from '@/components/projects/pending-item';
import { DraftBanner, NewProjectButton } from '@/components/projects/project-buttons';
import { ProjectCards } from '@/components/projects/project-cards';
import { Banner } from '@/components/ui/banner';
import { Empty, percent } from '@/components/ui/basics';
import { pageUser } from '@/lib/auth/session';
import { cx, formatDate } from '@/lib/utils';
import { dashboard } from '@/services/projects';

export const metadata = { title: 'Dashboard' };

const STEP = { request: ['Analyse request', ScanText], questions: ['Get answers', Send], prototype: ['Create prototype', PanelsTopLeft], review: ['Invite client', MessageCircle], approved: ['Get approval', ThumbsUp] } as const;
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

export default async function DashboardPage() {
  const user = await pageUser('DEVELOPER');
  const { stats: s, recent, pending, path, clarity, days, clients, openQuestions } = await dashboard(user);
  const tiles = [
    ['Total projects', s.total, Folder, many(clients, 'client'), '/projects', '#dde6ec'], ['Active', s.active, CircleHelp, `${many(openQuestions, 'question')} still open`, '/projects', '#d3dfb8'],
    ['Awaiting feedback', s.awaiting, Clock, 'in review with the client', '/projects?status=IN_REVIEW', '#f8d580'], ['Completed', s.completed, Award, 'approved by the client', '/completed', '#f3c5ad'],
  ] as const;
  const max = Math.max(1, ...days.map((d) => d.count)), total = days.reduce((n, d) => n + d.count, 0);
  return (
    <>
      <Banner title={`Welcome back, ${user.name.split(' ')[0]}`} action={<NewProjectButton />}>
        <p className="text-mut">{pending.length ? `${many(pending.length, 'client change')} waiting for you.` : s.total ? 'No client changes are waiting.' : 'Start with a message from a client.'}</p>
        {user.isDemo && <div><span className="tag">Demo data, shared by all visitors</span></div>}
      </Banner>
      <DraftBanner />
      <div className="desk">
        <div className="stack gap-4">
      <section className="card">
        <h2>Where your projects are</h2><p className="sm text-mut">Active projects by next step</p>
        <div className="path"><svg viewBox="0 0 1000 88" preserveAspectRatio="none" aria-hidden><path d="M100 27C180 27 220 57 300 57S420 27 500 27 620 57 700 57 820 27 900 27" /></svg><ol>{path.map(({ key, count }, i) => { const [label, Icon] = STEP[key]; return <li key={key} style={{ '--i': i } as CSSProperties}><Link href={`/projects?step=${key}`} className={cx(count > 0 && 'has')}><i><Icon size={19} aria-hidden /></i><span>{label}</span><b>{count}</b><small className="text-mut">{count === 1 ? 'project' : 'projects'}</small></Link></li>; })}</ol></div>
      </section>
        <section className="stack"><div className="row sp"><h2>Recent projects</h2>{s.total > 0 && <Link className="link sm" href="/projects">All projects</Link>}</div>
          {recent.length ? <ProjectCards rows={recent} /> : <div className="card"><Empty title="No projects yet">Create your first project to get started.</Empty></div>}
        </section>
        </div>
        <div className="stack gap-4">
      <div className="kpis">
        {tiles.map(([label, n, Icon, note, href, k]) => <Link key={label} href={href} className="stat" style={{ '--k': k } as CSSProperties}><span><Icon aria-hidden />{label}<ArrowRight className="go" size={17} aria-hidden /></span><b>{n}</b><small>{note}</small></Link>)}
      </div>
          {clarity.length > 0 && <>
          <section className="card"><h2>Clarity by project</h2><p className="sm text-mut mb-4">Share of points the client has settled</p>
            <div className="score">{clarity.map((p) => <Link key={p.id} href={`/projects/${p.id}/analyzer`} title={`${p.clarity.settled} of ${p.clarity.total} points settled`}><span className="truncate">{p.title}</span><b>{percent(p.clarity)}%</b><span className="track"><i style={{ width: `${percent(p.clarity)}%` }} /></span></Link>)}</div>
          </section>
          <section className="card flex flex-col"><h2>Client changes</h2><p className="sm text-mut">{total} in the last 14 days</p>
            {total ? <><ol className="days mt-auto">{days.map((d, i) => <li key={d.date} tabIndex={0} aria-label={`${formatDate(d.date)}: ${many(d.count, 'change')}`} style={{ '--i': i } as CSSProperties}><i style={{ height: `${(d.count / max) * 100}%` }} /><span aria-hidden>{formatDate(d.date).slice(0, -5)}: <b>{d.count}</b></span></li>)}</ol>
              <div className="row sp sm text-mut pt-1.5"><span>{formatDate(days[0]!.date).slice(0, -5)}</span><span>Busiest day: {max}</span><span>Today</span></div></> : <Empty title="No changes yet">They appear when a client marks something.</Empty>}
          </section>
          </>}
        </div>
      </div>
        <section className="card stack gap-2">
          <h2>Pending feedback</h2>
          {pending.length ? <div className="waiting">{pending.slice(0, 4).map((f) => <PendingItem key={f.id} f={f} />)}</div> : <Empty title="Nothing waiting">New client feedback will appear here.</Empty>}
          {pending.length > 4 && <Link className="btn g" href="/feedback">See all {pending.length}</Link>}
        </section>
    </>
  );
}
