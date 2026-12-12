import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '@/lib/ai/analyze';
import { validateAnalysis, type Analysis } from '@/lib/ai/evidence';
import { ruleAnalysis } from '@/lib/ai/rules';
import { languageOf } from '@/lib/analysis/tamil';
import type { Topic } from './cases';
import { TAMIL_FRESH, TAMIL_TUNING, type TamilCase } from './tamil-cases';

/** ACCURACY_AI=1 with an AI key scores the AI. TAMIL_REPORT=<file> writes the result of every message to a file. */
const AI = process.env.ACCURACY_AI === '1';
const TOPIC: Record<Topic, RegExp> = {
  budget: /budget|price|cost/i, deadline: /deadline|launch|timeline|\bdate\b/i, pages: /\bpages?\b/i, done: /definition of done|acceptance|finished|success/i,
  hosting: /hosting|domain/i, content: /content|assets|photos|text and images/i, payment: /payment/i,
};
const has = (s: string | null, part: string) => (s ?? '').toLowerCase().includes(part.toLowerCase());
const without = (s: string) => s.replace(/“[^”]*”/g, '');
/** English for the developer: no Tamil script and no Tanglish, except the client's own words in quotes. */
const english = (s: string) => !/\p{Script=Tamil}/u.test(without(s)) && languageOf(without(s)) === 'en';

type Result = { group: string; ok: boolean; what: string };
function check(c: TamilCase, a: Analysis): Result[] {
  const missing = (t: Topic) => a.missing.some((m) => TOPIC[t].test(m.text));
  const limits = a.confirmed.filter((x) => x.category === 'Limits' && /^no\b|\bnot\b/i.test(x.text)), wishes = a.confirmed.filter((x) => !limits.includes(x));
  const row = <T,>(group: string, list: T[] | undefined, show: (x: T) => string, test: (x: T) => boolean) => (list ?? []).map((x) => ({ group, ok: test(x), what: `${group}: ${show(x)}` }));
  const pair = ([en, said]: [string, string]) => `${en} ← “${said}”`;
  const questions = [...a.unclear, ...a.missing].map((x) => x.question).concat(a.extraQuestions);
  const quotes = [...a.confirmed, ...a.unclear].map((x) => x.evidence).filter((e): e is string => !!e);
  const brief = [...a.confirmed, ...a.unclear, ...a.missing].map((x) => x.text).concat(Object.values(a.brief).flat());
  return [
    { group: 'language', ok: languageOf(c.text) === c.language, what: `language: ${c.language}` },
    ...row('confirmed', c.confirmed, pair, ([en, said]) => wishes.some((x) => has(x.text, en) && has(x.evidence, said))),
    ...row('not wanted', c.limits, pair, ([en, said]) => limits.some((x) => has(x.text, en) && has(x.evidence, said))),
    ...row('unclear', c.unclear, (w) => `“${w}”`, (w) => a.unclear.some((x) => has(x.evidence, w))),
    ...row('never confirmed', c.never, (w) => w, (w) => ![...wishes.map((x) => x.text), ...a.brief.pages, ...a.brief.deliverables].some((x) => has(x, w))),
    ...row('missing', c.missing, (w) => w, missing),
    ...row('not missing', c.settled, (w) => w, (w) => !missing(w)),
    { group: 'exact quotes', ok: quotes.every((q) => c.text.includes(q)), what: `exact quotes: ${quotes.filter((q) => !c.text.includes(q)).join(' | ') || 'all'}` },
    { group: 'question language', ok: questions.length > 0 && questions.every((q) => languageOf(q) === c.language), what: `question language: ${questions.filter((q) => languageOf(q) !== c.language).join(' | ') || 'all'}` },
    { group: 'English brief', ok: brief.every(english), what: `English brief: ${brief.filter((x) => !english(x)).join(' | ') || 'all'}` },
  ];
}

const part = (l: Result[]) => `${l.filter((r) => r.ok).length}/${l.length}`;
const percent = (l: Result[]) => Math.round((l.filter((r) => r.ok).length / l.length) * 100);
async function score(name: string, cases: TamilCase[]) {
  const done: { c: TamilCase; a: Analysis; rows: Result[] }[] = [];
  for (const c of cases) {
    const a = AI ? (await analyzeRequest(c.text)).analysis : validateAnalysis(ruleAnalysis(c.text), c.text);
    done.push({ c, a, rows: check(c, a) });
  }
  const all = done.flatMap((d) => d.rows), groups = [...new Set(all.map((r) => r.group))].map((g) => `${g} ${part(all.filter((r) => r.group === g))}`).join(', ');
  console.log(`${name} (${AI ? 'AI' : 'rules'}): ${part(all)} = ${percent(all)}%  |  ${groups}${process.env.ACCURACY_LIST ? `\n  ${done.flatMap((d) => d.rows.filter((r) => !r.ok).map((r) => `${d.c.name}: ${r.what}`)).join('\n  ')}` : ''}`);
  return { done, all, rate: all.filter((r) => r.ok).length / all.length };
}

describe('accuracy on 30 labelled messages in Tamil and Tanglish', () => {
  const sets: { name: string; done: Awaited<ReturnType<typeof score>>['done'] }[] = [];
  it('has 30 messages', () => expect([...TAMIL_TUNING, ...TAMIL_FRESH]).toHaveLength(30));
  it.each([['Tuning set', TAMIL_TUNING, 0.95], ['Fresh set', TAMIL_FRESH, 0.6]] as const)('%s', async (name, cases, least) => {
    const s = await score(`Tamil ${name.toLowerCase()}`, cases);
    sets.push({ name, done: s.done });
    if (AI) return;
    // Whatever the labels say, these three are promises.
    for (const g of ['exact quotes', 'question language', 'English brief']) expect(s.all.filter((r) => r.group === g && !r.ok).map((r) => r.what)).toEqual([]);
    expect(s.all.filter((r) => r.group === 'never confirmed' && !r.ok).map((r) => r.what)).toEqual([]);
    expect(s.rate).toBeGreaterThanOrEqual(least);
  }, 900_000);
  it('writes the report when asked', () => {
    const file = process.env.TAMIL_REPORT;
    if (!file) return;
    const body = sets.map(({ name, done }) => `## ${name}: ${part(done.flatMap((d) => d.rows))} checks, ${percent(done.flatMap((d) => d.rows))}%\n\n${done.map(({ c, a, rows }) => [
      `### ${c.name} (${c.language === 'ta' ? 'Tamil' : 'Tanglish'}), ${part(rows)}`, c.text.split('\n').map((l) => `> ${l}  `).join('\n'),
      ['| Label | Brief for the developer | Client\'s exact words |', '| --- | --- | --- |', ...a.confirmed.map((x) => `| Confirmed | ${x.text} | ${x.evidence} |`), ...a.unclear.map((x) => `| Unclear | ${x.text} | ${x.evidence ?? ''} |`), `| Missing | ${a.missing.map((x) => x.text).join(', ')} | |`].join('\n').replace(/\|[^|\n]*\n[^|]/g, (m) => m.replace('\n', ' ')),
      `First question: ${a.unclear[0]?.question ?? a.missing[0]?.question ?? ''}`,
      rows.some((r) => !r.ok) ? `Wrong:\n${rows.filter((r) => !r.ok).map((r) => `- ${r.what}`).join('\n')}` : 'Every check passed.',
    ].join('\n\n')).join('\n\n')}`).join('\n\n');
    writeFileSync(file, `# ${AI ? 'AI' : 'Rules'}: 30 labelled messages in Tamil and Tanglish\n\nMade by \`TAMIL_REPORT=docs/tamil-accuracy.md npx vitest run tests/accuracy/tamil.test.ts\`. The messages were written for this project in the style of real chats; they are not from real clients.\n\n${body}\n`);
  });
});
