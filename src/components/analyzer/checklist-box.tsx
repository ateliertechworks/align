'use client';
import { Plus, X } from 'lucide-react';
import { CopyButton } from '@/components/shared/copy-button';
import { checklistText } from '@/lib/analysis/export';
import { TextareaAuto } from '@/components/ui/textarea-auto';
import { cx, uid } from '@/lib/utils';
import type { ChecklistItem } from '@/types';

export function ChecklistBox({ items, open, disabled, onChange, onSave }: {
  items: ChecklistItem[]; disabled: boolean;
  /** Points the client still has to settle. */
  open: string[];
  onChange: (next: (v: ChecklistItem[]) => ChecklistItem[], now?: boolean) => void; onSave: () => void;
}) {
  const done = items.filter((i) => i.done).length;
  const edit = (id: string, patch: Partial<ChecklistItem>, now?: boolean) => onChange((l) => l.map((i) => (i.id === id ? { ...i, ...patch } : i)), now);
  return (
    <section className="card">
      <div className="row sp"><h2>Checklist</h2><span className="sm text-mut">{done}/{items.length}</span></div>
      <div className="bar my-2.5"><i style={{ width: `${items.length ? (done / items.length) * 100 : 0}%` }} /></div>
      {items.length === 0 && <p className="sm text-mut">No items yet.</p>}
      {items.map((x) => (
        <div key={x.id} className="mb-1.5 flex items-center gap-2">
          <input type="checkbox" aria-label={`Done: ${x.title || 'new item'}`} checked={x.done} disabled={disabled} onChange={(e) => edit(x.id, { done: e.target.checked }, true)} />
          <TextareaAuto single aria-label="Checklist item" placeholder="New item" value={x.title} readOnly={disabled} maxLength={1000}
            className={cx(x.done && 'text-mut line-through')} onChange={(e) => edit(x.id, { title: e.target.value })} />
          <button className="btn g s icon" aria-label="Delete item" disabled={disabled} onClick={() => onChange((l) => l.filter((i) => i.id !== x.id))}><X size={15} aria-hidden /></button>
        </div>
      ))}
      <div className="row mt-2">
        <button className="btn g s" disabled={disabled} onClick={() => onChange((l) => [...l, { id: uid(), title: '', done: false, auto: false }])}><Plus size={15} aria-hidden /> Add item</button>
        <CopyButton text={() => checklistText(items, open)}>Copy</CopyButton>
        <button className="btn s" disabled={disabled} onClick={onSave}>Save</button>
      </div>
      {open.length > 0 && <div className="mt-4"><h3>Awaiting clarification ({open.length})</h3><ul className="sm mt-1 list-disc pl-5">{open.map((t) => <li key={t}>{t}</li>)}</ul></div>}
    </section>
  );
}
