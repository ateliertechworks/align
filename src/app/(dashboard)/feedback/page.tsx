import { PendingItem } from '@/components/projects/pending-item';
import { Empty } from '@/components/ui/basics';
import { pageUser } from '@/lib/auth/session';
import { pendingOf } from '@/services/projects';
import { projectsOf } from '@/services/repo';

export const metadata = { title: 'Pending Feedback' };

export default async function FeedbackPage() {
  const list = pendingOf(await projectsOf(await pageUser('DEVELOPER')));
  return (
    <>
      <h1>Pending Feedback</h1>
      <section className="card tint bg-t-peach fill gap-2">
        {list.length ? list.map((f) => <PendingItem key={f.id} f={f} />) : <Empty title="All caught up">No feedback is waiting for you.</Empty>}
      </section>
    </>
  );
}
