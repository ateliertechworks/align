'use client';
import { Check, Circle, Pencil, RefreshCw, Square } from 'lucide-react';
import { cx } from '@/lib/utils';
import type { MarkShape } from '@/types';

/** The one big action, right under the website. While marking it turns into the tools for the job. */
export function MarkBar(p: {
  marking: boolean; ready: boolean; hasMark: boolean; shape: MarkShape;
  onStart: () => void; onShape: (s: MarkShape) => void; onRetake: () => void; onCancel: () => void; onDone: () => void;
}) {
  if (!p.marking) return <button className="btn big" onClick={p.onStart}><Pencil size={20} aria-hidden /> Mark a change on this page</button>;
  const seg = (s: MarkShape, label: string, icon: React.ReactNode) => <button className={cx('seg', p.shape === s && 'on')} aria-pressed={p.shape === s} onClick={() => p.onShape(s)}>{icon} {label}</button>;
  return (
    <div className="markbar">
      {p.ready && (
        <div className="row flex-nowrap">
          <div className="segs">{seg('CIRCLE', 'Circle', <Circle size={14} aria-hidden />)}{seg('BOX', 'Box', <Square size={14} aria-hidden />)}</div>
          <button className="btn g s icon" aria-label="Take a new photo" title="Take a new photo" onClick={p.onRetake}><RefreshCw size={15} aria-hidden /></button>
        </div>
      )}
      <div className="row grow flex-nowrap justify-end">
        <button className="btn g" onClick={p.onCancel}>Cancel</button>
        {p.ready && <button className="btn big grow" disabled={!p.hasMark} onClick={p.onDone}><Check size={20} aria-hidden /> Done</button>}
      </div>
    </div>
  );
}
