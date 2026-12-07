'use client';
import { useState, type FormEvent } from 'react';
import { saveUrlAction } from '@/app/actions/review';
import { CopyButton } from '@/components/shared/copy-button';
import { Badge } from '@/components/ui/basics';
import { useAction } from '@/components/ui/toast';
import type { DeveloperReview } from '@/services/review';
import { PrototypeMaker } from './prototype-maker';
import type { ScriptState } from './website-preview';

export function DeploymentCard({ review, script, appOrigin }: { review: DeveloperReview; script: ScriptState; appOrigin: string }) {
  const { run, busy } = useAction();
  const [error, setError] = useState('');
  const d = review.deployment, proto = review.prototype;
  const detected = script.detected || !!d?.scriptDetected;
  const snippet = `<script src="${appOrigin}/review.js" defer></script>`;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const url = String(new FormData(e.currentTarget).get('url'));
    const r = await run(() => saveUrlAction(review.projectId, url));
    setError(r.ok ? '' : r.error);
  }
  return (
    <section className="card source">
      <div>
        <div className="row mb-1"><h2>Sample prototype</h2>{proto && <Badge tone={proto.outdated ? 'warn' : 'ok'}>{proto.outdated ? 'Brief changed since' : 'On screen'}</Badge>}</div>
        <p className="sm text-mut mb-2.5">{review.analyzed ? 'Built from the brief alone. Open details appear as “To be confirmed”.' : 'Analyse the client request first, then a prototype can be made from the brief.'}{d && !proto && review.analyzed && ' Creating one replaces the website shown below.'}</p>
        <PrototypeMaker projectId={review.projectId} current={proto?.style} disabled={review.locked || !review.analyzed} />
      </div>
      <div>
        <h2 className="mb-1">Your deployed website</h2>
        <p className="sm text-mut mb-2.5">Built the real site? Paste its public address to review that instead.</p>
        <form className="row" onSubmit={submit} noValidate>
          <div className="grow min-w-[200px]"><input key={d?.url} name="url" type="url" inputMode="url" placeholder="https://client-site.vercel.app" defaultValue={proto ? '' : d?.url} aria-label="Deployed website URL" readOnly={review.locked} /></div>
          <button className="btn g" disabled={busy || review.locked}>{busy ? 'Checking…' : 'Save URL'}</button>
        </form>
        {error && <p className="err" role="alert">{error}</p>}
        {script.otherOrigin && <p className="err">The website redirects to {script.otherOrigin}. Save that address instead, so the exact spot can be shown.</p>}
        {!proto && (
          <details className="mt-1">
            <summary className="py-1.5"><b>Optional: jump to the exact spot</b>{' '}<Badge tone={detected ? 'ok' : undefined}>{detected ? 'Connected ✓' : 'Not added'}</Badge></summary>
            <p className="sm text-mut my-1.5">Photos work on every public website without this. If you also add this line before &lt;/body&gt; on the client’s website, tapping a change scrolls the live page to the exact spot and highlights it.</p>
            <div className="row flex-nowrap"><input readOnly aria-label="Review script" value={snippet} onFocus={(e) => e.target.select()} /><CopyButton text={() => snippet}>Copy</CopyButton></div>
          </details>
        )}
      </div>
    </section>
  );
}
