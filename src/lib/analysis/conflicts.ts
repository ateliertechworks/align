import { partsNamed } from './site-parts';
import { MONEY, REJECTED, TIME, type Clause, type Statement } from './wording';

/** Two statements that cannot both be true. Neither may be confirmed until the client has chosen. */
export interface Conflict { topic: string; explanation: string; question: string; evidence: string; ranges: [number, number][] }

const NUMBER = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const PAGE_COUNT = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)[- ]pages?\b/gi;
const CORRECTION = /\b(actually|sorry|instead|correction|rather|make (it|that)|change (it|that)|second thoughts?)\b/i;
const plain = (s: string) => s.replace(/^\W*(actually|sorry|correction|instead)\W+/i, '').replace(/[.!?]+$/, '');

export function conflictsIn(statements: Statement[]): Conflict[] {
  const clauses = statements.filter((s) => !s.ignored).flatMap((s) => s.clauses), wanted = clauses.filter((c) => c.mood === 'plain');
  const out: Conflict[] = [];
  const add = (topic: string, found: { text: string; range: [number, number] }[]) => {
    const a = found[0]!.text, b = found.at(-1)!.text;
    out.push({ topic, evidence: b, ranges: found.map((f) => f.range), explanation: `The request says “${a}” and also “${b}”.`, question: `You wrote “${a}” and also “${b}”. Which one is right?` });
  };

  const counts = wanted.flatMap((c) => [...c.text.matchAll(PAGE_COUNT)].map((m) => ({
    value: NUMBER.includes(m[1]!.toLowerCase()) ? NUMBER.indexOf(m[1]!.toLowerCase()) : Number(m[1]), text: m[0], range: [c.start + m.index, c.start + m.index + m[0].length] as [number, number],
  })));
  if (new Set(counts.map((c) => c.value)).size > 1) add('Number of pages', counts);

  const facts = (is: (c: Clause) => boolean, value: RegExp) => wanted.filter(is).map((c) => ({ value: (c.text.match(value) ?? []).join(' ').toLowerCase(), text: plain(c.text), range: [c.start, c.end] as [number, number] }));
  const differ = (l: { value: string }[]) => new Set(l.map((x) => x.value)).size > 1;
  const budgets = facts((c) => MONEY.test(c.text) && (/budget/i.test(c.text) || CORRECTION.test(c.text)), /\d[\d.,]*\d|\d/g);
  if (differ(budgets)) add('Budget', budgets);
  const dates = facts((c) => TIME.test(c.text) && (/deadline|launch|go live|finish|need it/i.test(c.text) || CORRECTION.test(c.text)) && !/logo|photo|content|text\b/i.test(c.text), new RegExp(`${TIME.source}|\\d+`, 'gi'));
  if (differ(dates)) add('Deadline', dates);

  for (const no of clauses.filter((c) => c.mood === 'negated' && REJECTED.test(c.text))) {
    for (const part of partsNamed(no.text)) {
      const yes = wanted.find((c) => part.re.test(c.text)), m = yes?.text.match(part.re);
      if (!yes || !m || out.some((o) => o.topic.startsWith(part.label))) continue;
      add(`${part.label}: in or out of scope`, [{ text: m[0], range: [yes.start + m.index!, yes.start + m.index! + m[0].length] }, { text: plain(no.text), range: [no.start, no.end] }]);
    }
  }
  return out;
}
