'use client';
import { MapPin, Maximize2 } from 'lucide-react';
import { useState } from 'react';
import { decideRequestAction, updateFeedbackAction } from '@/app/actions/review';
import { History, ScopeBadge, ScopeEvidence } from '@/components/shared/scope-note';
import { Acceptance, Compare, EarlierPhotos } from '@/components/shared/proof';
import { imageSrc, Lightbox } from '@/components/shared/lightbox';
import { Empty } from '@/components/ui/basics';
import { enterTo, TextareaAuto } from '@/components/ui/textarea-auto';
import { useAction } from '@/components/ui/toast';
import { FEEDBACK_LABEL } from '@/lib/config';
import { pageName } from '@/lib/url/page-path';
import { cx, formatDate } from '@/lib/utils';
import type { DeveloperReview } from '@/services/review';
import type { FeedbackView } from '@/types';
import { ProofMaker, type TakePhoto } from './proof-maker';

const options = Object.entries(FEEDBACK_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>);
/** A new request that is not accepted can only stay Pending. */
const pendingOnly = Object.entries(FEEDBACK_LABEL).map(([k, l]) => <option key={k} value={k} disabled={k !== 'PENDING'}>{l}</option>);

/** Scope Guard: accept or decline a new request, with a reason the client sees, before work starts. */
function Decision({ projectId, f }: { projectId: string; f: FeedbackView }) {
  const { run, busy } = useAction();
  const [reason, setReason] = useState(f.decision?.reason ?? '');
  if (f.scope?.verdict !== 'NEW' || f.status !== 'PENDING') return null;
  const decide = (status: 'ACCEPTED' | 'DECLINED') => run(() => decideRequestAction(projectId, f.id, { status, reason }));
  return (
    <div className="mb-1.5" data-testid="decide">
      <label htmlFor={`d-${f.id}`}>Reason for the client</label>
      <TextareaAuto id={`d-${f.id}`} value={reason} maxLength={1000} placeholder="e.g. Extra page: 1 more day, $150" onChange={(e) => setReason(e.target.value)} />
      <div className="row mt-1.5">
        <button className="btn s" disabled={busy || f.decision?.status === 'ACCEPTED'} onClick={() => decide('ACCEPTED')}>Accept as additional work</button>
        <button className="btn g s" disabled={busy || !reason.trim() || f.decision?.status === 'DECLINED'} onClick={() => decide('DECLINED')}>Decline</button>
      </div>
    </div>
  );
}
interface ItemProps { projectId: string; f: FeedbackView; active: boolean; locked: boolean; photo: TakePhoto; onShow: (f: FeedbackView) => void }

function FeedbackItem({ projectId, f, active, locked, photo, onShow }: ItemProps) {
  const { run, busy } = useAction();
  const [draft, setDraft] = useState<string | null>(null);
  const [big, setBig] = useState(false);
  const response = draft ?? f.response, writing = draft !== null || !f.response, alt = `Change ${f.number}: photo with the client’s mark`;
  const reply = async () => { if (!busy && (await run(() => updateFeedbackAction(projectId, f.id, { response }))).ok) setDraft(null); };
  return (
    <div className={cx('item', active && 'active')} data-testid="feedback">
      <div className="row sp gap-y-1.5"><b>#{f.number} {f.mark ? 'Marked change' : 'General comment'}</b>
        <div className="row flex-nowrap gap-1.5 shrink-0 ml-auto"><ScopeBadge f={f} /><select className="min-h-8! py-1!" aria-label={`Status of feedback ${f.number}`} value={f.status} disabled={busy || f.acceptance === 'ACCEPTED'}
          onChange={(e) => { const status = e.target.value; void run(() => updateFeedbackAction(projectId, f.id, { status })); }}>{f.needsDecision ? pendingOnly : options}</select></div>
      </div>
      <div className="sm text-mut break-words">{formatDate(f.createdAt)}{f.mark && ` · Page: ${f.mark.pagePath ? pageName(f.mark.pagePath) : 'client’s own screenshot'}`}</div>
      {f.imageId && (
        <div className="relative my-1.5">
          <button className="shotlink" aria-label={`Go to change ${f.number} on the website`} onClick={() => onShow(f)}>
            {/* eslint-disable-next-line @next/next/no-img-element -- private, authorised image */}
            <img className="shot" src={imageSrc(f.imageId)} alt={alt} loading="lazy" />
            <span><MapPin size={14} aria-hidden /> Tap to go to this page</span>
          </button>
          <button className="btn g s icon absolute top-2 right-2 bg-white!" aria-label={`Enlarge ${alt}`} onClick={() => setBig(true)}><Maximize2 size={15} aria-hidden /></button>
        </div>
      )}
      <p className="my-1.5 whitespace-pre-wrap">{f.text}</p>
      <ScopeEvidence f={f} />
      <Decision projectId={projectId} f={f} />
      <Acceptance f={f} />
      <Compare f={f} />
      {!locked && f.status === 'COMPLETED' && f.acceptance === 'REVIEW' && <ProofMaker projectId={projectId} f={f} photo={photo} />}
      <EarlierPhotos f={f} />
      {!writing ? (
        // Sent: it reads like a message. Edit opens the box again.
        <div className="row my-1.5 flex-nowrap">
          <p className="grow rounded-lg bg-brand-soft p-2 text-[13px] whitespace-pre-wrap break-words" data-testid="sent-response"><b>You:</b> {f.response}</p>
          <button className="btn g s" aria-label={`Edit response to feedback ${f.number}`} onClick={() => setDraft(f.response)}>Edit</button>
        </div>
      ) : <>
      <label htmlFor={`r-${f.id}`}>Your response</label>
      <div className="row flex-nowrap">
        <TextareaAuto id={`r-${f.id}`} value={response} maxLength={4000} placeholder="Reply to the client" autoFocus={draft !== null && !!f.response} enterKeyHint="send" onKeyDown={enterTo(() => { if (response.trim() || f.response) void reply(); })} onChange={(e) => setDraft(e.target.value)} />
        <button className="btn s" disabled={busy || (!response.trim() && !f.response)} onClick={reply}>{f.response ? 'Save' : 'Send'}</button>
        {f.response && <button className="btn g s" disabled={busy} onClick={() => setDraft(null)}>Cancel</button>}
      </div>
      </>}
      <History f={f} />
      {big && f.imageId && <Lightbox src={imageSrc(f.imageId)} alt={alt} onClose={() => setBig(false)} />}
    </div>
  );
}

export function FeedbackManager({ list, activeId, signature: sig, gate, ...p }: { projectId: string; gate: DeveloperReview['gate']; locked: boolean; photo: TakePhoto; list: FeedbackView[]; activeId?: string; signature?: DeveloperReview['signature']; onShow: (f: FeedbackView) => void }) {
  const [filter, setFilter] = useState('');
  const shown = list.filter((f) => !filter || f.status === filter);
  return (
    <section className="card fill">
      <div className="row sp mb-2.5"><h2>Feedback</h2>
        <div><select className="min-h-8! py-1!" aria-label="Filter feedback" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">All</option>{options}</select></div>
      </div>
      {sig && (
        <p className="hint mb-2.5" data-testid="baseline">
          {sig.signed ? <>Requests are checked against brief version {sig.signed.version}, signed by {sig.signed.signedBy} on {formatDate(sig.signed.signedAt)}.{sig.changed && ' You changed the brief since: the client must sign the update before it counts.'}</>
            : 'The client has not signed the brief yet, so requests are not checked against it.'}
        </p>
      )}
      {gate.total > 0 && <p className="sm text-mut mb-2.5" data-testid="gate">{gate.accepted} of {gate.total} marked changes accepted by the client.{gate.open.length > 0 && ' Final approval unlocks when all are accepted.'}</p>}
      {shown.length ? <div className="stack gap-2">{shown.map((f) => <FeedbackItem key={f.id} f={f} active={f.id === activeId} {...p} />)}</div>
        : <Empty title="No feedback">Client feedback will appear here.</Empty>}
    </section>
  );
}
