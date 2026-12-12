'use client';
import { useState, type FormEvent } from 'react';
import { sendFeedbackAction } from '@/app/actions/review';
import { enterTo, TextareaAuto } from '@/components/ui/textarea-auto';
import { useAction } from '@/components/ui/toast';
import { pageName } from '@/lib/url/page-path';
import { uid } from '@/lib/utils';
import type { Picture } from './use-marking';

export function RequestChangeBox({ projectId, picture, onClear, onMark }: { projectId: string; picture: Picture | null; onClear: () => void; onMark: () => void }) {
  const { run, busy } = useAction();
  const [text, setText] = useState('');
  const [submitKey, setSubmitKey] = useState(uid);
  async function submit(e: FormEvent) {
    e.preventDefault();
    const form = new FormData();
    form.set('data', JSON.stringify({ submitKey, text, mark: picture?.mark ?? null }));
    if (picture) form.set('image', picture.blob, 'change.jpg');
    if (!(await run(() => sendFeedbackAction(projectId, form))).ok) return;
    setText('');
    setSubmitKey(uid());
    onClear();
  }
  return (
    <form onSubmit={submit}>
      {picture ? (
        <figure>
          <figcaption className="sm mb-1"><b>This is what the developer will see</b>{picture.mark.pagePath && <span className="text-mut"> · Page: {pageName(picture.mark.pagePath)}</span>}</figcaption>
          {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
          <img className="shot" src={picture.url} alt="Photo of the page with your mark" />
          <div className="row mt-2"><button type="button" className="btn g s" onClick={onMark}>Mark again</button><button type="button" className="btn g s" onClick={onClear}>Remove</button></div>
        </figure>
      ) : <ol className="sm text-mut list-decimal pl-[18px]"><li>Press “Mark a change on this page” under the website</li><li>Circle what should change on the photo</li><li>Describe it here and send</li></ol>}
      <label htmlFor="change">What should change?</label>
      <TextareaAuto id="change" rows={3} required maxLength={4000} placeholder="e.g. Make this button bigger" value={text} enterKeyHint="send" onKeyDown={(e) => enterTo(() => { if (!busy && text.trim()) e.currentTarget.form?.requestSubmit(); })(e)} onChange={(e) => setText(e.target.value)} />
      <button className="btn mt-3 w-full" disabled={busy || !text.trim()}>{busy ? 'Sending…' : 'Send feedback'}</button>
    </form>
  );
}
