import { ArrowRight, BellRing, CircleCheckBig, Hourglass } from 'lucide-react';
import Link from 'next/link';
import { Banner } from '@/components/ui/banner';
import { Avatar, Empty, StatusBadge } from '@/components/ui/basics';
import { pageUser } from '@/lib/auth/session';
import { cx, formatDate } from '@/lib/utils';
import { clientProjects } from '@/services/review';

export const metadata = { title: 'Your projects' };

export default async function ClientProjectsPage() {
  const list = await clientProjects(await pageUser('CLIENT')), waiting = list.filter((p) => p.mine).length;
  return (
    <>
      <Banner title="Your projects">
        <p className="text-[17px]">{!list.length ? 'Projects you have been invited to review.' : waiting ? <><b>{waiting} {waiting === 1 ? 'project needs' : 'projects need'} you now.</b> Start with the first one.</> : 'Nothing is waiting for you right now.'}</p>
      </Banner>
      {list.length ? (
        <div className="cprojects">
          {list.map((p) => {
            const done = p.status === 'COMPLETED', Icon = done ? CircleCheckBig : p.mine ? BellRing : Hourglass;
            return (
              <article key={p.id} className={cx('card pcard cproject', p.mine && 'mine', done && 'done')}>
                <div className="row sp"><span className="text-mut">{p.category}</span><StatusBadge status={p.status} /></div>
                <div><h2>{p.title}</h2><p className="text-mut mt-1">Updated {formatDate(p.updatedAt)}</p></div>
                <p className="todo"><Icon size={24} aria-hidden />{p.text}</p>
                {p.total > 0 && (
                  <div>
                    <div className="row sp mb-2"><span>Changes you accepted</span><b>{p.accepted} of {p.total}</b></div>
                    <div className="bar" aria-hidden><i style={{ width: `${(p.accepted / p.total) * 100}%` }} /></div>
                  </div>
                )}
                <div className="row flex-nowrap"><Avatar name={p.developerName} /><span className="min-w-0 break-words">Developer: <b>{p.developerName}</b></span></div>
                <Link className={cx('btn', !p.mine && 'g')} href={`/client/projects/${p.id}`} aria-label={`${p.button}: ${p.title}`}>{p.button} <ArrowRight size={19} aria-hidden /></Link>
              </article>
            );
          })}
        </div>
      ) : <section className="card fill"><Empty title="No projects yet">Open an invitation link from your developer to get started.</Empty></section>}
    </>
  );
}
