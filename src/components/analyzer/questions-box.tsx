'use client';
import { Plus, X } from 'lucide-react';
import { CopyButton } from '@/components/shared/copy-button';
import { TextareaAuto } from '@/components/ui/textarea-auto';
import { uid } from '@/lib/utils';
import type { Question } from '@/types';

export interface QuestionsValue { items: Question[]; draftMessage: string; draftAuto: boolean }

export function QuestionsBox({ value, disabled, onChange, onSave, build }: {
  value: QuestionsValue; disabled: boolean; onChange: (next: (v: QuestionsValue) => QuestionsValue) => void;
  onSave: () => void; build: (items: Question[]) => string;
}) {
  /** The draft follows the questions until the developer edits it by hand. */
  const setItems = (fn: (l: Question[]) => Question[]) => onChange((v) => {
    const items = fn(v.items);
    return { ...v, items, draftMessage: v.draftAuto ? build(items) : v.draftMessage };
  });
  const all = () => value.items.filter((q) => q.question.trim()).map((q, i) => `${i + 1}. ${q.question.trim()}`).join('\n');
  return (
    <section className="card tint bg-t-lav">
      <div className="row sp mb-2.5"><h2>Questions for the client</h2>
        <div className="row"><CopyButton text={all}>Copy all</CopyButton>
          <button className="btn g s" disabled={disabled} onClick={() => setItems((l) => [...l, { id: uid(), question: '', requirementId: null }])}><Plus size={15} aria-hidden /> Add</button>
        </div>
      </div>
      <div className="two gap-y-4">
        <div className="flex flex-col">
          {value.items.length === 0 && <p className="sm text-mut">No questions yet.</p>}
          {value.items.map((q, i) => (
            <div key={q.id} className="flex max-h-32 min-h-12 flex-1 items-center gap-1.5 border-b border-ink/5 py-1 last:border-0">
              <span className="sm text-mut w-5 flex-none">{i + 1}</span>
              <TextareaAuto single aria-label={`Question ${i + 1}`} placeholder="Write a question" value={q.question} readOnly={disabled} maxLength={1000}
                onChange={(e) => { const question = e.target.value; setItems((l) => l.map((x) => (x.id === q.id ? { ...x, question } : x))); }} />
              <CopyButton text={() => q.question} label={`Copy question ${i + 1}`} />
              <button className="btn g s icon" aria-label={`Delete question ${i + 1}`} disabled={disabled} onClick={() => setItems((l) => l.filter((x) => x.id !== q.id))}><X size={15} aria-hidden /></button>
            </div>
          ))}
        </div>
        <div>
          <label htmlFor="draft" className="mt-0">Draft message to the client</label>
          <TextareaAuto id="draft" rows={6} value={value.draftMessage} readOnly={disabled}
            onChange={(e) => { const draftMessage = e.target.value; onChange((v) => ({ ...v, draftMessage, draftAuto: false })); }} />
          <p className="sm text-mut my-1.5">{value.draftAuto ? 'Filled in automatically from the questions. You can edit it.' : 'Edited by you. Rebuild to fill it from the questions again.'}</p>
          <div className="row">
            <button className="btn g s" disabled={disabled} onClick={() => onChange((v) => ({ ...v, draftAuto: true, draftMessage: build(v.items) }))}>Rebuild</button>
            <CopyButton text={() => value.draftMessage}>Copy draft</CopyButton>
            <button className="btn s" disabled={disabled} onClick={onSave}>Save</button>
          </div>
        </div>
      </div>
    </section>
  );
}
