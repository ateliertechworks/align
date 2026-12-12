import type { Brief, ChecklistItem, Question, Requirement } from '@/types';
import { BRIEF_KEYS } from '@/types';
import { BRIEF_LABEL, TBC } from '../config';
import { lines } from '../utils';

export const briefText = (b: Brief) => BRIEF_KEYS.map((k) => `${BRIEF_LABEL[k]}:\n${b[k].trim() || TBC}`).join('\n\n');
/** What cannot be delivered or ticked off before the client answers. */
export const awaiting = (r: Requirement[]) => r.filter((x) => x.kind !== 'CONFIRMED').map((x) => x.text);
export const checklistText = (l: ChecklistItem[], open: string[] = []) => [
  l.filter((i) => i.title.trim()).map((i) => `- [${i.done ? 'x' : ' '}] ${i.title.trim()}`).join('\n'),
  open.length ? `Awaiting clarification:\n\n${open.map((t) => `- ${t}: ${TBC}`).join('\n')}` : '',
].filter(Boolean).join('\n\n');

/** One Markdown file with everything both sides agreed on, and everything still open. */
export function briefMarkdown(p: { title: string; client: string; request: string; brief: Brief; checklist: ChecklistItem[]; awaiting: string[]; questions: Question[] }) {
  const list = (s: string) => lines(s).map((l) => `- ${l}`).join('\n') || `_${TBC}_`;
  const open = p.questions.filter((q) => q.question.trim()).map((q, i) => `${i + 1}. ${q.english ?? q.question.trim()}`).join('\n');
  return [
    `# ${p.title}`, `Client: ${p.client}`,
    '## Original request', p.request.trim().split('\n').map((l) => `> ${l}`).join('\n'),
    ...BRIEF_KEYS.flatMap((k) => [`## ${BRIEF_LABEL[k]}`, k === 'overview' ? p.brief[k].trim() || `_${TBC}_` : list(p.brief[k])]),
    '## Deliverables checklist', checklistText(p.checklist, p.awaiting) || `_${TBC}_`,
    '## Questions still open', open || 'None.',
  ].join('\n\n') + '\n';
}
