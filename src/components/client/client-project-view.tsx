'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { approveAction } from '@/app/actions/review';
import { PhotoMarker } from '@/components/review/photo-marker';
import { WebsitePreview, type PreviewHandle } from '@/components/review/website-preview';
import { Acceptance, Compare, EarlierPhotos } from '@/components/shared/proof';
import { imageSrc, Lightbox } from '@/components/shared/lightbox';
import { History, ScopeBadge, ScopeEvidence } from '@/components/shared/scope-note';
import { Empty, FeedbackBadge, StatusBadge } from '@/components/ui/basics';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useAction, useToast } from '@/components/ui/toast';
import { useDevice } from '@/hooks/use-device';
import { pageName } from '@/lib/url/page-path';
import { formatDate } from '@/lib/utils';
import type { ClientProject } from '@/services/review';
import type { DeviceMode, FeedbackView } from '@/types';
import { BriefCard } from './brief-card';
import { ChangeDecision } from './change-decision';
import { MarkBar } from './mark-bar';
import { RequestChangeBox } from './request-change-box';
import { useMarking } from './use-marking';

export function ClientProjectView({ project: p }: { project: ClientProject }) {
  const preview = useRef<PreviewHandle>(null);
  const toast = useToast();
  const { device, setDevice } = useDevice();
  const m = useMarking(p.projectId, preview, `${p.deployment?.url} ${p.deployment?.revision}`);
  const site = p.deployment, home = site ? (site.pages[0]?.path ?? '/') : '/';
  const [path, setPath] = useState(home);
  const open = p.status !== 'COMPLETED', marking = m.step.at !== 'off';

  // Take the first photo quietly in the background, so that marking opens without waiting.
  const { prefetch } = m, hasSite = !!site && open;
  useEffect(() => {
    if (!hasSite) return;
    const t = setTimeout(() => prefetch(home, matchMedia('(max-width: 700px)').matches ? 'MOBILE' : 'DESKTOP').catch(() => {}), 1500);
    return () => clearTimeout(t);
  }, [hasSite, home, prefetch]);

  const start = (fresh = false) => {
    if (innerWidth <= 1000) document.getElementById('site')?.scrollIntoView({ block: 'start' });
    void m.start(path, device, fresh);
  };
  // While marking, choosing another page or device takes the matching photo.
  const pickPath = (next: string) => { setPath(next); if (marking && next !== path) void m.start(next, device); };
  const pickDevice = (d: DeviceMode) => { setDevice(d); if (marking && d !== device) void m.start(path, d); };
  async function done() {
    try {
      if (!(await m.finish(p.feedback.length + 1))) return;
      const box = document.getElementById('change');
      box?.focus({ preventScroll: true });
      document.getElementById('request')?.scrollIntoView({ block: innerWidth <= 1000 ? 'start' : 'nearest', behavior: 'smooth' });
    } catch {
      toast('The picture could not be created. Please try again.', true);
    }
  }
  const s = m.step;
  const cover = s.at === 'off' ? null
    : s.at === 'loading' ? <div className="empty border-0" role="status"><span className="spinner" /><b>Taking a photo of the page…</b><p className="sm">This takes a few seconds.</p></div>
      : s.at === 'failed' ? (
        <div className="empty border-0">
          <b>No photo of this page</b><p className="sm">{s.error} You can try again, or mark a screenshot of your own.</p>
          <div className="row justify-center"><button className="btn s" onClick={() => start(true)}>Try again</button>
            <label className="btn g s relative my-0 font-normal">Choose a screenshot
              <input type="file" accept="image/*" className="absolute inset-0 w-full cursor-pointer opacity-0" onChange={(e) => { const f = e.target.files?.[0]; if (f) void m.useOwn(f, device); }} /></label></div>
        </div>
      ) : <PhotoMarker photo={s.photo} shape={m.shape} rect={m.rect} startAt={s.startAt} onChange={m.setRect} />;

  return (
    <>
      <div className="row sp">
        <div className="row min-w-0"><Link className="btn g s" href="/client/projects">← Your projects</Link><div className="min-w-0"><h1>{p.title}</h1><div className="text-mut">Developer: {p.developerName}</div></div></div>
        <StatusBadge status={p.status} />
      </div>
      {p.approval && <div className="card"><b>Project completed</b><p className="text-[13px]">Approved by {p.approval.by} on {formatDate(p.approval.at)}.</p></div>}
      {p.isPrototype && open && <p className="hint">This is a sample prototype made from your brief. Anything marked “To be confirmed” is still open.</p>}
      <BriefCard project={p} open={open} />
      <div className="split">
        {site ? (
          <WebsitePreview ref={preview} photo={m.prefetch} projectId={p.projectId} site={site} device={device} onDevice={pickDevice} path={path} onPath={marking ? pickPath : setPath} cover={cover}
            note={s.at === 'marking' && <p className="hint"><span className="touch">Tap what should change. Drag the mark to move it, or its corner to resize.</span>{' '}<span className="mouse">Drag around what should change. Scroll to see the rest of the page.</span> Wrong page? Choose it above.</p>}
            footer={open && <MarkBar marking={marking} ready={s.at === 'marking'} hasMark={!!m.rect} shape={m.shape} onStart={() => start()} onShape={m.setShape} onRetake={() => start(true)} onCancel={m.cancel} onDone={done} />} />
        ) : <div className="pane"><Empty title="No website connected">Your developer has not added the website yet.</Empty></div>}
        <div className="stack">
          <section id="request" className="card scroll-mt-4">
            <h2 className="mb-1.5">Request a change</h2>
            {open ? <RequestChangeBox projectId={p.projectId} picture={m.picture} onClear={m.clear} onMark={() => start()} /> : <p className="text-mut">This project is completed.</p>}
          </section>
          <section className="card fill">
            <h2 className="mb-2">Your feedback</h2>
            {p.feedback.length ? <div className="stack gap-2">{p.feedback.map((f) => <Item key={f.id} f={f} projectId={p.projectId} open={open} />)}</div> : <Empty title="No feedback yet" />}
          </section>
          <ApprovalBox project={p} />
        </div>
      </div>
    </>
  );
}

function Item({ f, projectId, open }: { f: FeedbackView; projectId: string; open: boolean }) {
  const [big, setBig] = useState(false);
  const alt = `Change ${f.number}: photo with your mark`;
  return (
    <div className="item" data-testid="feedback">
      <div className="row sp"><b>#{f.number} {f.mark ? 'Marked change' : 'General comment'}</b><div className="row gap-1.5"><ScopeBadge f={f} /><FeedbackBadge status={f.status} /></div></div>
      <div className="sm text-mut break-words">{formatDate(f.createdAt)}{f.mark?.pagePath && ` · Page: ${pageName(f.mark.pagePath)}`}</div>
      {/* eslint-disable-next-line @next/next/no-img-element -- private, authorised image */}
      {f.imageId && !f.proof && <button className="my-1.5 block w-full cursor-zoom-in" aria-label={`Enlarge ${alt}`} onClick={() => setBig(true)}><img className="shot" src={imageSrc(f.imageId)} alt={alt} loading="lazy" /></button>}
      <p className="whitespace-pre-wrap">{f.text}</p>
      <ScopeEvidence f={f} client />
      {f.response && <p className="mt-1.5 rounded-lg bg-brand-soft p-2 text-[13px] whitespace-pre-wrap"><b>Developer:</b> {f.response}</p>}
      <Acceptance f={f} client />
      <Compare f={f} />
      {open && <ChangeDecision projectId={projectId} f={f} />}
      <EarlierPhotos f={f} />
      <History f={f} />
      {big && f.imageId && <Lightbox src={imageSrc(f.imageId)} alt={alt} onClose={() => setBig(false)} />}
    </div>
  );
}

const COLOURS = ['#e5aa35', '#2b4d70', '#f8d580', '#ff8d6b', '#22384f'];
const Confetti = () => (
  <div className="confetti" aria-hidden>{Array.from({ length: 70 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, background: COLOURS[i % 5], animationDelay: `${(i % 14) * 45}ms`, '--x': `${((i * 53) % 160) - 80}px`, '--r': `${(i * 97) % 900}deg` } as CSSProperties} />)}</div>
);

function ApprovalBox({ project: p }: { project: ClientProject }) {
  const { run, busy } = useAction();
  const [ask, setAsk] = useState(false), [party, setParty] = useState(false);
  const ready = p.status === 'READY_FOR_APPROVAL', { total, accepted, open } = p.gate, locked = open.length > 0;
  return (
    <section className="card">
      {party && <Confetti />}
      <h2>Final approval</h2>
      <p className="sm text-mut mb-2">{ready ? 'Check the updated website and your feedback, then confirm.' : p.approval ? 'Approved.' : 'Your developer will mark the project ready when changes are done.'}</p>
      {!p.approval && total > 0 && <p className="sm mb-2" data-testid="gate">{accepted} of {total} marked changes accepted.{locked && ` Accept every marked change to unlock this. Still open: ${open.map((n) => `#${n}`).join(', ')}.`}</p>}
      <button className="btn" disabled={!ready || locked || busy} onClick={() => setAsk(true)}>Confirm project</button>
      {ask && (
        <ConfirmDialog title="Confirm this project?" confirm="Yes, approve" busy={busy} onClose={() => setAsk(false)}
          onConfirm={async () => { const r = await run(() => approveAction(p.projectId)); setAsk(false); setParty(r.ok); }}>
          This marks the project as approved and completed. It records your name and today’s date.
        </ConfirmDialog>
      )}
    </section>
  );
}
