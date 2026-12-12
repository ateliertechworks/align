'use client';
import { useState } from 'react';
import { Badge, type Tone } from '@/components/ui/basics';
import { ACCEPTANCE_LABEL } from '@/lib/config';
import { howFar } from '@/lib/review/geometry';
import { pageName } from '@/lib/url/page-path';
import { formatDate } from '@/lib/utils';
import type { Acceptance as Status, FeedbackView } from '@/types';
import { imageSrc, Lightbox } from './lightbox';

const TONE: Record<Status, Tone | undefined> = { WAITING: undefined, REVIEW: 'warn', ACCEPTED: 'ok', REOPENED: 'bad' };

/** Which page and which part of it the client marked. */
export const areaOf = (f: FeedbackView) => {
  const m = f.mark;
  if (!m) return '';
  return `${m.pagePath ? `${pageName(m.pagePath)}, about ${howFar(m)}% down the page` : 'client’s own screenshot'} (${m.device === 'MOBILE' ? 'mobile' : 'desktop'})`;
};

/** Before and After Proof: the client's answer to one marked change, for both sides of the review. */
export function Acceptance({ f, client }: { f: FeedbackView; client?: boolean }) {
  if (!f.acceptance) return null;
  const r = f.review;
  return (
    <div className="sm my-1.5" data-testid="acceptance">
      <div className="row gap-1.5"><span>{client ? 'Your acceptance:' : 'Client’s acceptance:'}</span><Badge tone={TONE[f.acceptance]}>{ACCEPTANCE_LABEL[f.acceptance]}</Badge></div>
      {r && <p className="mt-1 whitespace-pre-wrap"><b>{r.status === 'ACCEPTED' ? 'Accepted' : 'Reopened'} by {client ? 'you' : r.by}</b> on {formatDate(r.at)}{r.note && <>: {r.note}</>}</p>}
    </div>
  );
}

interface Shot { title: string; src: string | null; date?: string; alt: string }
/** Two photos of the same area next to each other. Tap one to enlarge it. */
export function SideBySide({ shots, label }: { shots: [Shot, Shot]; label: string }) {
  const [big, setBig] = useState<Shot | null>(null);
  return (
    <div className="my-1.5" role="group" aria-label={label} data-testid="compare">
      <p className="sm mb-1"><b>{label}</b></p>
      <div className="grid grid-cols-2 items-start gap-2">
        {shots.map((s) => (
          <figure key={s.title} className="min-w-0">
            <figcaption className="sm mb-1"><b>{s.title}</b>{s.date && <span className="text-mut"> · {formatDate(s.date)}</span>}</figcaption>
            {/* eslint-disable-next-line @next/next/no-img-element -- private, authorised image */}
            {s.src ? <button type="button" className="block w-full cursor-zoom-in" aria-label={`Enlarge ${s.alt}`} onClick={() => setBig(s)}><img className="shot" src={s.src} alt={s.alt} loading="lazy" /></button> : <p className="sm text-mut">No photo was sent with this change.</p>}
          </figure>
        ))}
      </div>
      {big?.src && <Lightbox src={big.src} alt={big.alt} onClose={() => setBig(null)} />}
    </div>
  );
}
export const beforeShot = (f: FeedbackView): Shot => ({ title: 'Before', src: f.imageId && imageSrc(f.imageId), date: f.createdAt, alt: `Change ${f.number}: before` });

export function Compare({ f }: { f: FeedbackView }) {
  if (!f.proof) return null;
  return (
    <SideBySide label={`Change #${f.number} on ${areaOf(f)}`}
      shots={[beforeShot(f), { title: 'After', src: imageSrc(f.proof.imageId), date: f.proof.at, alt: `Change ${f.number}: after` }]} />
  );
}

/** Every earlier round stays visible, next to the same original photo. */
export function EarlierPhotos({ f }: { f: FeedbackView }) {
  const earlier = f.proofs.filter((x) => x.round !== f.proof?.round);
  if (!earlier.length) return null;
  return (
    <details className="sm mt-1.5" data-testid="earlier">
      <summary className="text-mut cursor-pointer">Earlier photos ({earlier.length})</summary>
      {earlier.toReversed().map((x) => (
        <div key={x.round}>
          <SideBySide label={`Change #${f.number}, photo ${x.round}`} shots={[beforeShot(f), { title: 'After', src: imageSrc(x.imageId), date: x.at, alt: `Change ${f.number}: photo ${x.round}` }]} />
          <p>{x.decision ? <>Reopened by {x.decision.by} on {formatDate(x.decision.at)}{x.decision.note && `: ${x.decision.note}`}</> : 'Replaced by a newer photo before it was reviewed.'}</p>
        </div>
      ))}
    </details>
  );
}
