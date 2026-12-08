import { describe, expect, it } from 'vitest';
import { analyzeRequest } from '@/lib/ai/analyze';
import { validateAnalysis, type Analysis } from '@/lib/ai/evidence';
import { ruleAnalysis } from '@/lib/ai/rules';
import { FRESH, HELD_OUT, TUNING, type Case, type Topic } from './cases';

/** Run with ACCURACY_AI=1 and a GEMINI_API_KEY or GROQ_API_KEY to score the AI on the same requests. */
const AI = process.env.ACCURACY_AI === '1';
const TOPIC: Record<Topic, RegExp> = {
  budget: /budget|price|cost/i, deadline: /deadline|launch|timeline|\bdate\b/i, pages: /\bpages?\b/i, done: /definition of done|acceptance|finished|success/i,
  hosting: /hosting|domain/i, content: /content|assets|photos|text and images/i, payment: /payment/i,
};
const has = (s: string, part: string) => s.toLowerCase().includes(part.toLowerCase());

type Result = { group: string; ok: boolean; what: string };
function check(c: Case, a: Analysis): Result[] {
  const missing = (t: Topic) => a.missing.some((m) => TOPIC[t].test(m.text));
  const wishes = [...a.confirmed.filter((x) => x.category !== 'Limits' || !/\b(no|not|without|never)\b|n['’]t\b/i.test(x.text)).map((x) => x.text), ...a.brief.pages, ...a.brief.deliverables, ...a.brief.deadlines];
  const row = (group: string, words: string[] | undefined, test: (w: string) => boolean) => (words ?? []).map((w) => ({ group, ok: test(w), what: `${c.name}: ${group} “${w}”` }));
  return [
    ...row('confirmed', c.confirmed, (w) => a.confirmed.some((x) => has(x.text, w) || has(x.evidence, w))),
    ...row('never confirmed', c.never, (w) => !wishes.some((x) => has(x, w))),
    ...row('unclear', c.unclear, (w) => a.unclear.some((x) => has(x.evidence, w))),
    ...row('missing', c.missing, (w) => missing(w as Topic)),
    ...row('not missing', c.settled, (w) => !missing(w as Topic)),
  ];
}

async function score(name: string, cases: Case[]) {
  const all: Result[] = [];
  for (const c of cases) all.push(...check(c, AI ? (await analyzeRequest(c.text)).analysis : validateAnalysis(ruleAnalysis(c.text), c.text)));
  const part = (l: Result[]) => `${l.filter((r) => r.ok).length}/${l.length}`;
  const groups = [...new Set(all.map((r) => r.group))].map((g) => `${g} ${part(all.filter((r) => r.group === g))}`).join(', ');
  const rate = all.filter((r) => r.ok).length / all.length;
  console.log(`${name} (${AI ? 'AI' : 'rules'}): ${part(all)} = ${Math.round(rate * 100)}%  |  ${groups}${process.env.ACCURACY_LIST ? '\n  ' + all.filter((r) => !r.ok).map((r) => r.what).join('\n  ') : ''}`);
  return { rate, invented: all.filter((r) => r.group === 'never confirmed' && !r.ok).map((r) => r.what) };
}

describe('accuracy on labelled requests', () => {
  it('tuning set', async () => {
    const s = await score('Tuning set', TUNING);
    if (AI) return;
    expect(s.invented).toEqual([]);
    expect(s.rate).toBeGreaterThanOrEqual(0.95);
  }, 900_000);
  it('held-out set', async () => {
    const s = await score('Held-out set', HELD_OUT);
    if (!AI) expect(s.rate).toBeGreaterThanOrEqual(0.75);
  }, 900_000);
  it('fresh set', async () => {
    const s = await score('Fresh set', FRESH);
    if (!AI) expect(s.rate).toBeGreaterThanOrEqual(0.6);
  }, 900_000);
});
