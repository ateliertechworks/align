import { partsNamed } from './site-parts';
import { amounts, languageOf } from './tamil';
import { inLanguage } from './talk';
import { meaningOf, MONEY, REJECTED, TIME, type Clause, type Statement } from './wording';

/** Two statements that cannot both be true. Neither may be confirmed until the client has chosen. */
export interface Conflict { topic: string; explanation: string; question: string; english: string; evidence: string; ranges: [number, number][] }

const NUMBER = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const PAGE_COUNT = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)[- ]pages?\b/gi;
const CORRECTION = /\b(actually|sorry|instead|correction|rather|make (it|that)|change (it|that)|second thoughts?)\b/i;
const plain = (s: string) => s.replace(/^\W*(actually|sorry|correction|instead)\W+/i, '').replace(/[.!?]+$/, '');

export function conflictsIn(statements: Statement[]): Conflict[] {
  const clauses = statements.filter((s) => !s.ignored).flatMap((s) => s.clauses), wanted = clauses.filter((c) => c.mood === 'plain');
  const out: Conflict[] = [], all = statements.map((s) => s.text).join('\n');
  const add = (topic: string, found: { text: string; range: [number, number] }[]) => {
    const a = found[0]!.text, b = found.at(-1)!.text;
    out.push({ topic, evidence: b, ranges: found.map((f) => f.range), explanation: `The request says “${a}” and also “${b}”.`, question: inLanguage(languageOf(all)).which(a, b), english: inLanguage('en').which(a, b) });
  };

  const counts = wanted.flatMap((c) => [...meaningOf(c).matchAll(PAGE_COUNT)].map((m) => ({
    value: NUMBER.includes(m[1]!.toLowerCase()) ? NUMBER.indexOf(m[1]!.toLowerCase()) : Number(m[1]), text: c.en ? plain(c.text) : m[0], range: (c.en ? [c.start, c.end] : [c.start + m.index, c.start + m.index + m[0].length]) as [number, number],
  })));
  if (new Set(counts.map((c) => c.value)).size > 1) add('Number of pages', counts);

  const facts = (is: (c: Clause) => boolean, value: RegExp) => wanted.filter(is).map((c) => ({ value: ((c.en ? amounts(c.en) : c.text).match(value) ?? []).join(' ').toLowerCase(), text: plain(c.text), range: [c.start, c.end] as [number, number] }));
  const differ = (l: { value: string }[]) => new Set(l.map((x) => x.value)).size > 1;
  const budgets = facts((c) => MONEY.test(meaningOf(c)) && (/budget/i.test(meaningOf(c)) || CORRECTION.test(meaningOf(c))), /\d[\d.,]*\d|\d/g);
  if (differ(budgets)) add('Budget', budgets);
  const dates = facts((c) => TIME.test(meaningOf(c)) && (/deadline|launch|go live|finish|need it/i.test(meaningOf(c)) || CORRECTION.test(meaningOf(c))) && !/logo|photo|content|text\b/i.test(meaningOf(c)), new RegExp(`${TIME.source}|\\d+`, 'gi'));
  if (differ(dates)) add('Deadline', dates);

  for (const no of clauses.filter((c) => c.mood === 'negated' && REJECTED.test(meaningOf(c)))) {
    for (const part of partsNamed(meaningOf(no))) {
      const yes = wanted.find((c) => part.re.test(meaningOf(c))), m = yes && meaningOf(yes).match(part.re);
      if (!yes || !m || out.some((o) => o.topic.startsWith(part.label))) continue;
      add(`${part.label}: in or out of scope`, [yes.en ? { text: plain(yes.text), range: [yes.start, yes.end] } : { text: m[0], range: [yes.start + m.index!, yes.start + m.index! + m[0].length] }, { text: plain(no.text), range: [no.start, no.end] }]);
    }
  }
  return out;
}
