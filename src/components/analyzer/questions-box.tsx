'use client';
import { CircleHelp, Mail, MessageCircle, Plus, X } from 'lucide-react';
import { CopyButton } from '@/components/shared/copy-button';
import { TextareaAuto } from '@/components/ui/textarea-auto';
import { priorityOf } from '@/lib/analysis/priority';
import { uid } from '@/lib/utils';
import type { Question } from '@/types';

export interface QuestionsValue { items: Question[]; draftMessage: string; draftAuto: boolean }

interface Props { value: QuestionsValue; disabled: boolean; onChange: (next: (v: QuestionsValue) => QuestionsValue) => void; build: (items: Question[]) => string }

export function QuestionsBox({ value, disabled, onChange, build }: Props) {
  /** The draft follows the questions until the developer edits it by hand. */
  const setItems = (fn: (l: Question[]) => Question[]) => onChange((v) => {
    const items = fn(v.items);
    return { ...v, items, draftMessage: v.draftAuto ? build(items) : v.draftMessage };
  });
  const all = () => value.items.filter((q) => q.question.trim()).map((q, i) => `${i + 1}. ${q.question.trim()}`).join('\n');
  return (
    <section className="card">
      <div className="row sp mb-2 min-h-[54px] flex-nowrap"><h2><CircleHelp size={20} aria-hidden />Questions</h2>
        <div className="row flex-none flex-nowrap gap-1.5"><CopyButton text={all} label="Copy all questions" />
          <button className="btn g s icon" aria-label="Add question" disabled={disabled} onClick={() => setItems((l) => [...l, { id: uid(), question: '', requirementId: null }])}><Plus size={15} aria-hidden /></button>
        </div>
      </div>
        <div className="col">
          {value.items.length === 0 && <p className="sm text-mut">No questions yet.</p>}
          {value.items.map((q, i) => (
            <div key={q.id} className="qrow">
              <span className="sm text-mut w-5 flex-none">{i + 1}</span><span className={`prio ${q.priority ?? priorityOf(q.question)}`}>{q.priority ?? priorityOf(q.question)}</span>
              <TextareaAuto single aria-label={`Question ${i + 1}`} placeholder="Write a question" value={q.question} readOnly={disabled} maxLength={1000}
                onChange={(e) => { const question = e.target.value; setItems((l) => l.map((x) => (x.id === q.id ? { ...x, question, english: undefined } : x))); }} />
              <CopyButton text={() => q.question} label={`Copy question ${i + 1}`} />
              <button className="btn g s icon" aria-label={`Delete question ${i + 1}`} disabled={disabled} onClick={() => setItems((l) => l.filter((x) => x.id !== q.id))}><X size={15} aria-hidden /></button>
              {q.english && <p className="sm text-mut order-2 basis-full">In English: {q.english}</p>}
            </div>
          ))}
        </div>
    </section>
  );
}

/** The message that carries the questions to the client. */
export function DraftBox({ value, disabled, onChange, build, onSave }: Props & { onSave: () => void }) {
  return (
    <section className="card">
        <div>
          <label htmlFor="draft" className="mt-0 mb-2 font-head text-[19px]">Draft message to the client</label>
          <TextareaAuto id="draft" rows={6} value={value.draftMessage} readOnly={disabled}
            onChange={(e) => { const draftMessage = e.target.value; onChange((v) => ({ ...v, draftMessage, draftAuto: false })); }} />
          <p className="sm text-mut my-1.5">{value.draftAuto ? 'Filled in automatically from the questions. You can edit it.' : 'Edited by you. Rebuild to fill it from the questions again.'}</p>
          <div className="row">
            <button className="btn g s" disabled={disabled} onClick={() => onChange((v) => ({ ...v, draftAuto: true, draftMessage: build(v.items) }))}>Rebuild</button>
            <CopyButton text={() => value.draftMessage}>Copy draft</CopyButton>
            {value.draftMessage && <>
              <a className="btn g s" href={`mailto:?subject=${encodeURIComponent('A few questions about your project')}&body=${encodeURIComponent(value.draftMessage)}`}><Mail size={15} aria-hidden /> Email</a>
              <a className="btn g s" href={`https://wa.me/?text=${encodeURIComponent(value.draftMessage)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={15} aria-hidden /> WhatsApp</a>
            </>}
            <button className="btn s" disabled={disabled} onClick={onSave}>Save</button>
          </div>
        </div>
    </section>
  );
}
