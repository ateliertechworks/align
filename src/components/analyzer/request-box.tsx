'use client';
import { MessageSquareText, Pencil } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { TextareaAuto } from '@/components/ui/textarea-auto';
import { segments } from '@/lib/analysis/highlight';
import { REQUEST_MAX } from '@/lib/config';
import { cx } from '@/lib/utils';
import type { Requirement } from '@/types';

const STEPS = ['Reading the request…', 'Matching evidence…', 'Building brief and checklist…'];

function Progress() {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 900);
    return () => clearInterval(t);
  }, []);
  return <div className="mt-2.5" role="status"><div className="bar"><i style={{ width: `${(step + 1) * 31}%` }} /></div><p className="sm text-mut mt-1">{STEPS[step]}</p></div>;
}

export function RequestBox(p: {
  value: string; disabled: boolean; working: boolean; by: string;
  /** The analysed text and what was found in it. */
  request: string; items: Requirement[]; active: string | null; onActive: (id: string | null) => void; onPick: (id: string) => void;
  onChange: (v: string) => void; onAnalyze: () => void; onSave: () => void;
}) {
  const [edit, setEdit] = useState(false);
  const parts = useMemo(() => segments(p.request, p.items), [p.request, p.items]);
  const marked = !!p.by && !edit && p.value === p.request;
  return (
    <section className="card" id="request">
      <div className="row sp mb-2 min-h-[54px] flex-nowrap"><h2><MessageSquareText size={20} aria-hidden />Client request</h2>{marked && <button className="btn g s icon" aria-label="Edit request" disabled={p.disabled} onClick={() => setEdit(true)}><Pencil size={15} aria-hidden /></button>}</div>
      <div className="col">
        <div className={p.working ? 'scanbox go' : 'scanbox'}>
          {marked ? (
            <div className="source-text" aria-label="Marked message">
              {parts.map((s, i) => (s.id ? <mark key={i} className={cx(s.kind === 'UNCLEAR' ? 'warn' : 'ok', p.active === s.id && 'on')} onMouseEnter={() => p.onActive(s.id)} onMouseLeave={() => p.onActive(null)} onClick={() => p.onPick(s.id!)}>{s.text}</mark> : s.text))}
            </div>
          ) : <TextareaAuto rows={9} aria-label="Original client request" maxLength={REQUEST_MAX} placeholder="Paste the message or email you received from the client"
            value={p.value} readOnly={p.disabled} onChange={(e) => p.onChange(e.target.value)} />}
        </div>
        {p.working && <Progress />}
      </div>
      <p className="sm text-mut my-2">{p.by === 'rules' ? 'Basic analysis: no AI was available. ' : p.by ? `Analysed by AI (${p.by === 'gemini' ? 'Gemini' : 'Groq'}). ` : ''}Results are suggestions to review.</p>
      <div className="row gap-2">
        <button className="btn hi flex-auto whitespace-nowrap" disabled={p.disabled} onClick={() => { setEdit(false); p.onAnalyze(); }}>{p.working ? 'Analysing…' : 'Analyse request'}</button>
        <button className="btn g flex-auto" aria-label="Save analysis" disabled={p.disabled} onClick={p.onSave}>Save</button>
      </div>
    </section>
  );
}
