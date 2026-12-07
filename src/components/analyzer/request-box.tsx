'use client';
import { useEffect, useState } from 'react';
import { TextareaAuto } from '@/components/ui/textarea-auto';
import { REQUEST_MAX } from '@/lib/config';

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
  onChange: (v: string) => void; onAnalyze: () => void; onSave: () => void;
}) {
  return (
    <section className="card tint bg-t-sand">
      <h2 className="mb-2.5">Original client request</h2>
      <TextareaAuto rows={3} aria-label="Original client request" maxLength={REQUEST_MAX} placeholder="Paste the message or email you received from the client"
        value={p.value} readOnly={p.disabled} onChange={(e) => p.onChange(e.target.value)} />
      {p.working && <Progress />}
      <div className="row mt-2.5">
        <button className="btn" disabled={p.disabled} onClick={p.onAnalyze}>{p.working ? 'Analysing…' : 'Analyse request'}</button>
        <button className="btn g" disabled={p.disabled} onClick={p.onSave}>Save analysis</button>
        <span className="sm text-mut">{p.by === 'rules' ? 'Basic analysis: no AI was available. ' : p.by ? `Analysed by AI (${p.by === 'gemini' ? 'Gemini' : 'Groq'}). ` : ''}Results are suggestions to review.</span>
      </div>
    </section>
  );
}
