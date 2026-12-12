import { languageOf } from './tamil';
import { inLanguage } from './talk';

/** The client sees a short list first. Parsing a reply skips this line. */
export const LATER = inLanguage('en').draft.later;
const FIRST = 5;

/** The message a developer sends to the client, in the language of the questions: numbered questions, each with an Answer line. The questions are already sorted by priority. */
export function buildDraft(clientName: string, questions: { question: string }[]) {
  const list = questions.map((q) => q.question.trim()).filter(Boolean);
  if (!list.length) return '';
  const t = inLanguage(languageOf(list.join('\n'))).draft;
  const body = list.map((q, i) => `${i === FIRST ? `${t.later}\n\n` : ''}${i + 1}. ${q}\n   ${t.answer} `).join('\n\n');
  return `${t.hello(clientName.trim().split(/\s+/)[0]!)}\n\n${t.intro}\n\n${body}\n\n${t.thanks}`;
}
