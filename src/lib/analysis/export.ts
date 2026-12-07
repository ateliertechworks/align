import type { Brief, ChecklistItem, Question } from '@/types';
import { BRIEF_KEYS } from '@/types';
import { BRIEF_LABEL, TBC } from '../config';
import { lines } from '../utils';

export const briefText = (b: Brief) => BRIEF_KEYS.map((k) => `${BRIEF_LABEL[k]}:\n${b[k].trim() || TBC}`).join('\n\n');
export const checklistText = (l: ChecklistItem[]) => l.filter((i) => i.title.trim()).map((i) => `- [${i.done ? 'x' : ' '}] ${i.title.trim()}`).join('\n');

/** One Markdown file with everything both sides agreed on, and everything still open. */
export function briefMarkdown(p: { title: string; client: string; request: string; brief: Brief; checklist: ChecklistItem[]; questions: Question[] }) {
  const list = (s: string) => lines(s).map((l) => `- ${l}`).join('\n') || `_${TBC}_`;
  const open = p.questions.filter((q) => q.question.trim()).map((q, i) => `${i + 1}. ${q.question.trim()}`).join('\n');
  return [
    `# ${p.title}`, `Client: ${p.client}`,
    '## Original request', p.request.trim().split('\n').map((l) => `> ${l}`).join('\n'),
    ...BRIEF_KEYS.flatMap((k) => [`## ${BRIEF_LABEL[k]}`, k === 'overview' ? p.brief[k].trim() || `_${TBC}_` : list(p.brief[k])]),
    '## Deliverables checklist', checklistText(p.checklist) || `_${TBC}_`,
    '## Questions still open', open || 'None.',
  ].join('\n\n') + '\n';
}
