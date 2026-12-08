/** The client sees a short list first. Parsing a reply skips this line. */
export const LATER = 'Less urgent, answer when you can:';
const FIRST = 5;

/** The message a developer sends to the client: numbered questions, each with an Answer line. The questions are already sorted by priority. */
export function buildDraft(clientName: string, questions: { question: string }[]) {
  const list = questions.map((q) => q.question.trim()).filter(Boolean);
  if (!list.length) return '';
  const body = list.map((q, i) => `${i === FIRST ? `${LATER}\n\n` : ''}${i + 1}. ${q}\n   Answer: `).join('\n\n');
  return `Hi ${clientName.trim().split(/\s+/)[0]},\n\nThanks for your request. To get started I need a few details:\n\n${body}\n\nThanks!`;
}
