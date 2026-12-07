/** The message a developer sends to the client: numbered questions, each with an Answer line. */
export function buildDraft(clientName: string, questions: { question: string }[]) {
  const list = questions.map((q) => q.question.trim()).filter(Boolean);
  if (!list.length) return '';
  const body = list.map((q, i) => `${i + 1}. ${q}\n   Answer: `).join('\n\n');
  return `Hi ${clientName.trim().split(/\s+/)[0]},\n\nThanks for your request. To get started I need a few details:\n\n${body}\n\nThanks!`;
}
