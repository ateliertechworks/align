import { Check } from 'lucide-react';
import type { CSSProperties } from 'react';
import { cx } from '@/lib/utils';
import type { ProjectSteps } from '@/services/projects';

export const STEP_LABELS: [keyof ProjectSteps, string, string][] = [
  ['request', 'Analyse request', 'Request analysed'], ['questions', 'Get answers', 'Client answered'], ['prototype', 'Create prototype', 'Site ready'], ['review', 'Invite client', 'Client joined'], ['approved', 'Get approval', 'Approved'],
];

export function Steps({ steps }: { steps: ProjectSteps }) {
  const now = STEP_LABELS.findIndex(([k]) => !steps[k]);
  return <ol className="steps" aria-label="Progress">{STEP_LABELS.map(([k, todo, done], i) => <li key={k} style={{ '--i': i } as CSSProperties} className={cx(steps[k] && 'done', i === now && 'now')} aria-current={i === now ? 'step' : undefined}><i>{steps[k] ? <Check size={18} aria-label="Completed" /> : i + 1}</i><span>{steps[k] ? done : todo}</span></li>)}</ol>;
}
