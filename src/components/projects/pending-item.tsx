'use client';
import Link from 'next/link';
import { updateFeedbackAction } from '@/app/actions/review';
import { imageSrc } from '@/components/shared/lightbox';
import { FeedbackBadge } from '@/components/ui/basics';
import { useAction } from '@/components/ui/toast';
import { pageName } from '@/lib/url/page-path';
import { formatDate } from '@/lib/utils';
import type { pendingOf } from '@/services/projects';

/** One waiting change. Its photo and "Open change" go straight to the page that should change. */
export function PendingItem({ f }: { f: ReturnType<typeof pendingOf>[number] }) {
  const { run, busy } = useAction();
  const href = `/projects/${f.projectId}/review?change=${encodeURIComponent(f.id)}`;
  return (
    <div className="item">
      <div className="row sp flex-nowrap"><b className="min-w-0">{f.title}</b><FeedbackBadge status={f.status} /></div>
      <div className="sm text-mut break-words">{f.clientName} · {formatDate(f.createdAt)}{f.mark?.pagePath && ` · Page: ${pageName(f.mark.pagePath)}`}</div>
      {/* eslint-disable-next-line @next/next/no-img-element -- private, authorised image */}
      {f.imageId && <Link href={href} className="my-1.5 block max-w-[560px]"><img className="shot" src={imageSrc(f.imageId)} alt={`Go to this change: ${f.text}`} loading="lazy" /></Link>}
      <p className="my-1.5 whitespace-pre-wrap">{f.text}</p>
      <div className="row">
        <button className="btn g s" disabled={busy} onClick={() => run(() => updateFeedbackAction(f.projectId, f.id, { status: 'COMPLETED' }))}>Mark resolved</button>
        <Link className="btn s" href={href}>{f.mark ? 'Open change' : 'Open project'}</Link>
      </div>
    </div>
  );
}
