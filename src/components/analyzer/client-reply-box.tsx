'use client';
import { TextareaAuto } from '@/components/ui/textarea-auto';

export function ClientReplyBox(p: { value: string; note: string; disabled: boolean; working: boolean; onChange: (v: string) => void; onApply: () => void }) {
  return (
    <section className="card tint bg-t-sand">
      <h2>Client’s reply</h2>
      <p className="sm text-mut mb-2">Paste the answered draft here, with the answers after each “Answer:”. Updating refills the missing details in the analysis, brief, checklist and questions.</p>
      <TextareaAuto rows={4} aria-label="Client’s reply" placeholder="Paste the client’s answered draft here" maxLength={20000} value={p.value} readOnly={p.disabled} onChange={(e) => p.onChange(e.target.value)} />
      {p.note && <p className="sm mt-2" role="status"><b>{p.note}</b></p>}
      <button className="btn mt-2.5" disabled={p.disabled} onClick={p.onApply}>{p.working ? 'Updating…' : 'Update analysis from reply'}</button>
    </section>
  );
}
