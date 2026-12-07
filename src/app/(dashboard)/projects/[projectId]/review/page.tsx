import { DeveloperReviewBoard } from '@/components/review/developer-review';
import { AutoRefresh } from '@/components/shared/auto-refresh';
import { orNotFound, pageUser } from '@/lib/auth/session';
import { appOrigin } from '@/lib/url/origin';
import { developerReview } from '@/services/review';

export const metadata = { title: 'Live Project Review' };

export default async function ReviewPage({ params, searchParams }: { params: Promise<{ projectId: string }>; searchParams: Promise<{ change?: string | string[] }> }) {
  const user = await pageUser('DEVELOPER');
  const origin = await appOrigin();
  const review = await orNotFound(developerReview((await params).projectId, user, origin));
  const { change } = await searchParams;
  return <><AutoRefresh /><DeveloperReviewBoard key={review.projectId + review.deployment?.url} review={review} appOrigin={origin} change={String(change ?? '')} /></>;
}
