import { Badge } from '@/components/ui/basics';
import { BRIEF_LABEL, DECISION_LABEL, SCOPE_LABEL } from '@/lib/config';
import { formatDate } from '@/lib/utils';
import type { FeedbackView } from '@/types';

/** Scope Guard: whether a request is part of the signed brief, for both sides of the review. */
export const ScopeBadge = ({ f }: { f: FeedbackView }) =>
  f.scope ? <span data-testid="scope"><Badge tone={f.scope.verdict === 'IN_BRIEF' ? 'ok' : f.decision?.status === 'DECLINED' ? 'bad' : 'warn'}>{SCOPE_LABEL[f.scope.verdict]}</Badge></span> : null;

/** The evidence from the signed brief, and the developer's decision on a new request. */
export function ScopeEvidence({ f, client }: { f: FeedbackView; client?: boolean }) {
  const s = f.scope, d = f.decision;
  if (!s) return null;
  const where = s.section ? ` (${BRIEF_LABEL[s.section]})` : '';
  return (
    <div className="sm my-1.5" data-testid="scope-evidence">
      {s.verdict === 'IN_BRIEF' ? <p>Covered by signed brief v{s.signedVersion}{where}:</p>
        : s.excluded ? <p><b>Additional scope.</b> Signed brief v{s.signedVersion} rules this out{where}:</p>
          : <p><b>Additional scope.</b> Nothing in signed brief v{s.signedVersion} covers this request.</p>}
      {s.line && <p className="quote">“{s.line}”</p>}
      {s.verdict === 'NEW' && (d ? (
        <p className="mt-1.5 rounded-lg bg-brand-soft p-2 whitespace-pre-wrap" data-testid="decision"><b>{DECISION_LABEL[d.status]} by {client ? 'your developer' : d.by}</b> on {formatDate(d.at)}{d.reason && <>: {d.reason}</>}</p>
      ) : <p className="text-mut">{client ? 'Your developer will accept or decline it before any work starts.' : 'Accept or decline it before starting work.'}</p>)}
    </div>
  );
}

export function History({ f }: { f: FeedbackView }) {
  if (!f.history.length) return null;
  return (
    <details className="sm mt-1.5">
      <summary className="text-mut cursor-pointer">History ({f.history.length})</summary>
      <ol className="mt-1 stack gap-0.5">{f.history.map((h, i) => <li key={i}><span className="text-mut">{formatDate(h.at)} · {h.by}:</span> {h.text}</li>)}</ol>
    </details>
  );
}
