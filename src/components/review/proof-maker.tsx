'use client';
import { useEffect, useRef, useState } from 'react';
import { addProofAction } from '@/app/actions/review';
import { areaOf, beforeShot, SideBySide } from '@/components/shared/proof';
import { useAction } from '@/components/ui/toast';
import { areaPicture, loadPhoto, smallPicture, type Photo } from '@/lib/review/annotate';
import type { DeviceMode, FeedbackView, ProofSource } from '@/types';

export type TakePhoto = (path: string, device: DeviceMode, fresh?: boolean) => Promise<Photo>;
type Step = { at: 'idle'; error?: string } | { at: 'loading' } | { at: 'ready'; blob: Blob; url: string; source: ProofSource };

/** After a marked change is completed: photograph the same area again, or upload a photo, compare, and send it to the client. */
export function ProofMaker({ projectId, f, photo }: { projectId: string; f: FeedbackView; photo: TakePhoto }) {
  const { run, busy } = useAction();
  const [step, setStep] = useState<Step>({ at: 'idle' });
  const turn = useRef(0), url = step.at === 'ready' ? step.url : null;
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const mark = f.mark;
  if (!mark) return null;
  // The app can only open pages of the website that is connected now.
  const path = f.elsewhere ? null : mark.pagePath;

  async function make(source: ProofSource, picture: () => Promise<Blob>) {
    const mine = ++turn.current;
    setStep({ at: 'loading' });
    let next: Step;
    try {
      const blob = await picture();
      next = { at: 'ready', blob, url: URL.createObjectURL(blob), source };
    } catch (e) {
      next = { at: 'idle', error: source === 'UPLOAD' ? 'This picture could not be read.' : `${e instanceof Error ? e.message : 'The photo could not be taken.'} You can upload a photo instead.` };
    }
    if (mine === turn.current) setStep(next);
  }
  const take = () => make('CAPTURE', async () => areaPicture(await photo(path!, mark.device, true), mark));
  const choose = (file: File) => make('UPLOAD', async () => {
    const src = URL.createObjectURL(file);
    try {
      return await smallPicture(await loadPhoto(src));
    } finally {
      URL.revokeObjectURL(src);
    }
  });
  async function send() {
    if (step.at !== 'ready') return;
    const form = new FormData();
    form.set('source', step.source);
    form.set('image', step.blob, 'after.jpg');
    if ((await run(() => addProofAction(projectId, f.id, form))).ok) setStep({ at: 'idle' });
  }

  if (step.at === 'loading') return <p className="sm text-mut my-1.5" role="status">Preparing the photo… This takes a few seconds.</p>;
  if (step.at === 'ready') {
    return (
      <div className="my-1.5" data-testid="proof-maker">
        <SideBySide label={`Change #${f.number}: check before sending`} shots={[beforeShot(f), { title: 'After', src: step.url, alt: `Change ${f.number}: new photo` }]} />
        <div className="row"><button className="btn s" disabled={busy} onClick={send}>{busy ? 'Sending…' : 'Send to client'}</button><button className="btn g s" disabled={busy} onClick={() => setStep({ at: 'idle' })}>Cancel</button></div>
      </div>
    );
  }
  return (
    <div className="my-1.5" data-testid="proof-maker">
      <p className="sm text-mut mb-1.5">{f.proof ? 'You can replace the photo until your client has reviewed it. The earlier one is kept.' : `Show your client the result: a photo of ${areaOf(f)}. The change can be accepted once there is one.`}</p>
      {step.error && <p className="sm mb-1.5" role="alert">{step.error}</p>}
      <div className="row">
        {path && <button className="btn s" onClick={take}>Take a photo of the page</button>}
        <label className="btn g s relative my-0 font-normal">Upload a photo
          <input type="file" accept="image/*" className="absolute inset-0 w-full cursor-pointer opacity-0" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void choose(file); }} /></label>
      </div>
    </div>
  );
}
