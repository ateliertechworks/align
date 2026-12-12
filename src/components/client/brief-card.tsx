'use client';
import { useState } from 'react';
import { signBriefAction } from '@/app/actions/review';
import { Badge } from '@/components/ui/basics';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useAction } from '@/components/ui/toast';
import { BRIEF_LABEL, TBC } from '@/lib/config';
import { cx, formatDate } from '@/lib/utils';
import type { ClientProject } from '@/services/review';
import { BRIEF_KEYS, type Brief } from '@/types';

/** The project brief, as before, plus Scope Guard: the client signs it and sees which version is the agreed baseline. */
export function BriefCard({ project: p, open }: { project: ClientProject; open: boolean }) {
  const { run, busy } = useAction();
  const [ask, setAsk] = useState(false);
  const { signed, changed, canSign, briefVersion } = p.signature;
  // Once signed, the signed version is what was agreed. A newer draft is shown on request.
  const [draft, setDraft] = useState(false);
  const shown: Brief = signed && changed && !draft ? signed.brief : p.brief;
  const showingDraft = !signed || !changed || draft;
  return (
    <details className="card">
      <summary><b>Project brief</b>{' '}
        {signed && !changed ? <Badge tone="ok">Signed · version {signed.version}</Badge> : signed ? <Badge tone="warn">Update waiting for your signature</Badge> : canSign ? <Badge tone="warn">Not signed yet</Badge> : null}
      </summary>
      {signed && (
        <p className="hint mt-2" data-testid="signature">
          You signed version {signed.version} on {formatDate(signed.signedAt)}. Every change you request is checked against it: requests it does not cover are marked “New request” and your developer accepts or declines them before starting.
          {changed && <> Your developer has updated the brief since. <button type="button" className="btn g s ml-1" onClick={() => setDraft(!draft)}>{draft ? `Show signed version ${signed.version}` : 'Review the update'}</button></>}
        </p>
      )}
      <div className="two">
        {BRIEF_KEYS.filter((k) => k !== 'unresolved').map((k) => (
          <div key={k} className={cx(k === 'overview' && 'col-span-full')}><h3 className="mt-3">{BRIEF_LABEL[k]}</h3><div className={cx('whitespace-pre-wrap', !shown[k].trim() && 'text-mut')}>{shown[k].trim() || TBC}</div></div>
        ))}
      </div>
      {open && canSign && showingDraft && (
        <div className="row mt-3">
          <button className="btn" disabled={busy} onClick={() => setAsk(true)}>{signed ? `Sign version ${signed.version + 1}` : 'Sign the brief'}</button>
          <span className="sm text-mut">Signing makes this the agreed scope of the project.</span>
        </div>
      )}
      {ask && (
        <ConfirmDialog title="Sign this brief?" confirm="Yes, sign" busy={busy} onClose={() => setAsk(false)}
          onConfirm={async () => { await run(() => signBriefAction(p.projectId, briefVersion)); setAsk(false); setDraft(false); }}>
          This records your name and today’s date. Later change requests are compared with this version, and anything it does not cover is treated as additional work.
        </ConfirmDialog>
      )}
    </details>
  );
}
