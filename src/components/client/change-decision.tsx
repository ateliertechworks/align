'use client';
import { useState } from 'react';
import { decideChangeAction } from '@/app/actions/review';
import { enterTo, TextareaAuto } from '@/components/ui/textarea-auto';
import { useAction } from '@/components/ui/toast';
import type { FeedbackView } from '@/types';

/** The client accepts one marked change, or sends it back with a note. */
export function ChangeDecision({ projectId, f }: { projectId: string; f: FeedbackView }) {
  const { run, busy } = useAction();
  const [note, setNote] = useState<string | null>(null);
  if (f.acceptance !== 'REVIEW' && f.acceptance !== 'ACCEPTED') return null;
  const declined = f.decision?.status === 'DECLINED', noPhoto = !f.proof && !declined;
  const decide = async (status: 'ACCEPTED' | 'REOPENED') => {
    if ((await run(() => decideChangeAction(projectId, f.id, { status, note: status === 'REOPENED' ? note ?? '' : '', round: f.proofs.length }))).ok) setNote(null);
  };
  return (
    <div className="my-1.5" data-testid="change-decision">
      {f.acceptance === 'REVIEW' && (declined || noPhoto) && <p className="sm text-mut mb-1.5">{declined ? 'Your developer declined this request. Accept to leave it out of the project, or reopen it to ask again.' : 'Your developer has not added a photo of the result yet. You can accept the change after seeing it.'}</p>}
      {note === null ? (
        <div className="row">
          {f.acceptance === 'REVIEW' && <button className="btn s" disabled={busy || noPhoto} onClick={() => decide('ACCEPTED')}>Accept</button>}
          <button className="btn g s" disabled={busy} onClick={() => setNote('')}>Reopen</button>
        </div>
      ) : (
        <>
          <label htmlFor={`n-${f.id}`}>What still needs correcting?</label>
          {/* Ready to type at once, except on touch screens, where the keyboard would cover the photos. */}
          <TextareaAuto id={`n-${f.id}`} autoFocus={matchMedia('(hover: hover)').matches} value={note} maxLength={1000} placeholder="e.g. The button is still too small" enterKeyHint="send" onKeyDown={enterTo(() => { if (!busy) void decide('REOPENED'); })} onChange={(e) => setNote(e.target.value)} />
          <div className="row mt-1.5"><button className="btn s" disabled={busy} onClick={() => decide('REOPENED')}>Send back</button><button className="btn g s" disabled={busy} onClick={() => setNote(null)}>Cancel</button></div>
        </>
      )}
    </div>
  );
}
