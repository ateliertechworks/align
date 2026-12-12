'use client';
import { X } from 'lucide-react';
import { useRef, useState } from 'react';
import { imageSrc } from '@/components/shared/lightbox';
import { Empty } from '@/components/ui/basics';
import { useDevice } from '@/hooks/use-device';
import { usePhotos } from '@/hooks/use-photos';
import { howFar } from '@/lib/review/geometry';
import { pageName } from '@/lib/url/page-path';
import { cx } from '@/lib/utils';
import type { DeveloperReview } from '@/services/review';
import type { FeedbackView } from '@/types';
import { DeploymentCard } from './deployment-card';
import { FeedbackManager } from './feedback-manager';
import { InviteCard } from './invite-card';
import { WebsitePreview, type PreviewHandle, type ScriptState } from './website-preview';

/** Nothing live to jump to: show the photo instead. */
const needsPhoto = (f: FeedbackView, r: DeveloperReview) => !f.mark?.pagePath || f.elsewhere || r.deployment?.embedStatus === 'BLOCKED';

export function DeveloperReviewBoard({ review: r, appOrigin, change }: { review: DeveloperReview; appOrigin: string; change?: string }) {
  const preview = useRef<PreviewHandle>(null);
  const photo = usePhotos(r.projectId, `${r.deployment?.url} ${r.deployment?.revision}`);
  // Coming from the dashboard with ?change=...: open right at that change.
  const [first] = useState(() => r.feedback.find((f) => f.id === change && f.mark) ?? null);
  const { device, setDevice } = useDevice(first?.mark?.device), start = first?.elsewhere ? null : first?.mark;
  const [path, setPath] = useState(start?.pagePath ?? r.deployment?.pages[0]?.path ?? '/');
  const [script, setScript] = useState<ScriptState>({ detected: false, otherOrigin: null });
  const [shown, setShown] = useState<{ f: FeedbackView; n: number; photo: boolean } | null>(first && { f: first, n: 1, photo: needsPhoto(first, r) });
  function show(f: FeedbackView) {
    if (!f.mark) return;
    setShown((s) => ({ f, n: (s?.n ?? 0) + 1, photo: needsPhoto(f, r) }));
    if (!f.elsewhere) preview.current?.show(f.mark);
  }
  const mark = shown?.f.mark, toggle = (photo: boolean) => setShown((s) => s && { ...s, photo });
  return (
    <>
      <DeploymentCard review={r} script={script} appOrigin={appOrigin} />
      <div className="split">
        {r.deployment ? (
          <WebsitePreview ref={preview} photo={photo} projectId={r.projectId} site={r.deployment} device={device} onDevice={setDevice} path={path} onPath={setPath} onScript={setScript}
            mark={mark} pulse={shown?.n} start={start}
            note={shown && mark && (
              <div className="hint row sp flex-nowrap">
                <span><b>Change #{shown.f.number}</b>{mark.pagePath && <> on {pageName(mark.pagePath)}{shown.f.elsewhere ? ', marked on an earlier website' : !script.detected && `, about ${howFar(mark)}% down the page`}</>}</span>
                <div className="row flex-nowrap">
                  <div className="segs"><button className={cx('seg', !shown.photo && 'on')} aria-pressed={!shown.photo} onClick={() => toggle(false)}>Live</button><button className={cx('seg', shown.photo && 'on')} aria-pressed={shown.photo} onClick={() => toggle(true)}>Photo</button></div>
                  <button className="btn g s icon" aria-label="Close change" onClick={() => setShown(null)}><X size={15} aria-hidden /></button>
                </div>
              </div>
            )}
            // eslint-disable-next-line @next/next/no-img-element -- private, authorised image
            cover={shown?.photo && shown.f.imageId ? <div className="photo grid"><img className="m-auto max-h-full max-w-full" src={imageSrc(shown.f.imageId)} alt={`Change ${shown.f.number}`} /></div> : null} />
        ) : <div className="pane"><Empty title="Nothing to review yet">Create a prototype or enter a deployed address above.</Empty></div>}
        <div className="stack"><InviteCard review={r} /><FeedbackManager projectId={r.projectId} list={r.feedback} gate={r.gate} locked={r.locked} photo={photo} signature={r.signature} activeId={shown?.f.id} onShow={show} /></div>
      </div>
    </>
  );
}
