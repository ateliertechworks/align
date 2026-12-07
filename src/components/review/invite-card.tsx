'use client';
import { useState } from 'react';
import { inviteAction, markReadyAction, reopenAction, revokeInviteAction } from '@/app/actions/review';
import { CopyButton } from '@/components/shared/copy-button';
import { Badge } from '@/components/ui/basics';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useAction } from '@/components/ui/toast';
import { formatDate } from '@/lib/utils';
import type { DeveloperReview } from '@/services/review';

export function InviteCard({ review: r }: { review: DeveloperReview }) {
  const { run, busy } = useAction();
  const [link, setLink] = useState<{ link: string; expiresAt: string } | null>(null);
  const [ask, setAsk] = useState(false);
  const invite = async () => {
    const res = await run(() => inviteAction(r.projectId));
    if (res.ok) setLink(res.data);
  };
  const shown = link && r.inviteExpiresAt === link.expiresAt ? link.link : null;
  return (
    <section className="card">
      <h2 className="mb-1">Client</h2>
      <p className="mb-2.5 text-[13px]">{r.client.name} · {r.client.email} {r.joined ? <Badge tone="ok">Joined</Badge> : <Badge tone="warn">Not joined</Badge>}</p>
      {!r.locked && (
        <div className="row">
          <button className="btn" disabled={busy || !r.deployment} onClick={invite}>{r.inviteExpiresAt ? 'New invite link' : 'Invite client'}</button>
          {r.status === 'IN_REVIEW' && <button className="btn g" disabled={busy} onClick={() => setAsk(true)}>Mark ready for approval</button>}
          {r.status === 'READY_FOR_APPROVAL' && <button className="btn g" disabled={busy} onClick={() => run(() => reopenAction(r.projectId))}>Reopen review</button>}
        </div>
      )}
      {!r.deployment && <p className="sm text-mut mt-1.5">Create a prototype or save a website URL first.</p>}
      {r.inviteExpiresAt && (
        <div className="mt-2.5">
          {shown ? (
            <><p className="sm text-mut mb-1">Invite link (expires {formatDate(r.inviteExpiresAt)}). Send it to your client:</p>
              <div className="row flex-nowrap"><input readOnly value={shown} aria-label="Invite link" onFocus={(e) => e.target.select()} /><CopyButton text={() => shown}>Copy</CopyButton></div></>
          ) : <p className="sm text-mut">An invite link is active until {formatDate(r.inviteExpiresAt)}. For security it is shown only once; create a new one to copy it again.</p>}
          <button className="link sm mt-1.5 py-1" disabled={busy} onClick={() => run(() => revokeInviteAction(r.projectId))}>Revoke link</button>
        </div>
      )}
      {r.approval && <p className="mt-2 text-[13px]"><Badge tone="ok">Approved</Badge> by {r.approval.by} on {formatDate(r.approval.at)}</p>}
      {ask && (
        <ConfirmDialog title="Mark ready for approval?" confirm="Mark ready" busy={busy} onClose={() => setAsk(false)}
          onConfirm={async () => { await run(() => markReadyAction(r.projectId)); setAsk(false); }}>
          The client will be able to confirm the project.
        </ConfirmDialog>
      )}
    </section>
  );
}
