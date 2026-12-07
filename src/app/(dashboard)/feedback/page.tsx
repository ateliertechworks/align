import { PendingItem } from '@/components/projects/pending-item';
import { Banner } from '@/components/ui/banner';
import { Empty } from '@/components/ui/basics';
import { pageUser } from '@/lib/auth/session';
import { pendingOf } from '@/services/projects';
import { projectsOf } from '@/services/repo';

export const metadata = { title: 'Pending Feedback' };

export default async function FeedbackPage() {
  const list = pendingOf(await projectsOf(await pageUser('DEVELOPER')));
  return (
    <>
      <Banner title="Pending Feedback"><p className="text-mut">Changes your clients are waiting for.</p></Banner>
      <section className="card fill gap-2">
        {list.length ? <div className="waiting">{list.map((f) => <PendingItem key={f.id} f={f} />)}</div> : <Empty title="All caught up">No feedback is waiting for you.</Empty>}
      </section>
    </>
  );
}
