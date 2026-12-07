import { describe, expect, it, vi } from 'vitest';
import { analyzeRequest, askJson } from '@/lib/ai/analyze';
import { hasEvidence, validateAnalysis } from '@/lib/ai/evidence';
import { ruleAnalysis } from '@/lib/ai/rules';
import { analysisSchema } from '@/lib/ai/schema';
import { buildDraft } from '@/lib/analysis/draft';
import { applyAnswers, mergeLines, parseReply, type ReplyState } from '@/lib/analysis/reply';
import type { Requirement } from '@/types';

const REQ = 'We need a modern website. It should have a home page and a menu page. Customers must order with a payment system.';

describe('evidence', () => {
  it('ignores case, whitespace and curly quotes but nothing else', () => {
    expect(hasEvidence('It’s  “Fast”', 'well, it\'s\n"fast" ok')).toBe(true);
    expect(hasEvidence('home and menu page', REQ)).toBe(false);
    expect(hasEvidence('', REQ)).toBe(false);
  });
  it('demotes unsupported items to missing and drops unsupported brief lines', () => {
    const a = validateAnalysis(analysisSchema.parse({
      confirmed: [{ requirement: 'Home page', evidence: 'a home page' }, { requirement: 'Stripe checkout', evidence: 'pay with Stripe' }],
      unclear: [{ requirement: 'Modern', evidence: 'very modern', explanation: 'x', question: 'What is modern?' }], missing: [],
      brief: { pages: [{ text: 'Home', evidence: 'home page' }, { text: 'Blog', evidence: 'blog' }], deliverables: [], responsibilities: [], constraints: [], deadlines: [] },
    }), REQ);
    expect(a.confirmed.map((c) => c.text)).toEqual(['Home page']);
    expect(a.unclear).toEqual([]);
    expect(a.missing.map((m) => m.text)).toEqual(['Stripe checkout', 'Modern']);
    expect(a.brief.pages).toEqual(['Home']);
  });
  it('rejects malformed output, moves on to the next AI and gives up cleanly', async () => {
    expect(analysisSchema.safeParse({ confirmed: 'x' }).success).toBe(false);
    const good = '```json\n{"confirmed":[],"unclear":[],"missing":[]}\n```', calls: string[] = [];
    const ai = (name: 'gemini' | 'groq', ...replies: string[]) => ({ name, generateJson: async () => { calls.push(name); return replies.shift() ?? 'oops'; } });
    expect((await askJson('', {}, analysisSchema, [ai('gemini'), ai('groq', good)]))?.by).toBe('groq');
    expect((await askJson('', {}, analysisSchema, [ai('gemini', 'oops', good)]))?.by).toBe('gemini');
    expect(calls).toEqual(['gemini', 'groq', 'gemini', 'gemini']);
    expect(await askJson('', {}, analysisSchema, [ai('gemini'), ai('groq')])).toBeNull();
    expect(await askJson('', {}, analysisSchema, [])).toBeNull();
  });
  it('talks to Gemini and Groq in their own formats', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'g-key');
    vi.stubEnv('GROQ_API_KEY', 'q-key');
    const json = '{"confirmed":[{"requirement":"Home page","evidence":"a home page"}],"unclear":[],"missing":[]}';
    let geminiUp = true;
    const http = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => (String(url).includes('googleapis')
      ? geminiUp ? Response.json({ candidates: [{ content: { parts: [{ text: 'thinking', thought: true }, { text: json }] } }] }) : new Response('busy', { status: 429 })
      : Response.json({ choices: [{ message: { content: json } }] })));
    expect(await analyzeRequest(REQ)).toMatchObject({ by: 'gemini', analysis: { confirmed: [{ text: 'Home page' }] } });
    geminiUp = false;
    expect((await analyzeRequest(REQ)).by).toBe('groq');
    http.mockResolvedValue(new Response('down', { status: 500 }));
    expect((await analyzeRequest(REQ)).by).toBe('rules');
    http.mockRestore();
    vi.unstubAllEnvs();
  });
});

describe('basic rules', () => {
  it('produces only items that pass the evidence check and never names a gateway', () => {
    const a = validateAnalysis(ruleAnalysis(REQ), REQ);
    expect(a.confirmed).toHaveLength(2);
    expect(a.unclear).toHaveLength(1);
    expect(a.missing.map((m) => m.text)).toContain('Payment provider');
  });
});

describe('draft and reply', () => {
  it('round-trips a draft the client filled in, also when quoted by an email app', () => {
    const draft = buildDraft('Asha Raman', [{ question: 'Budget?' }, { question: ' ' }, { question: 'Launch date?' }]);
    expect(draft).toMatch(/^Hi Asha,/);
    const filled = draft.replace('Answer: ', 'Answer: 500 USD').replace(/Answer: \n\nThanks!/, 'Answer: 1 June\n\nThanks!');
    const want = [{ question: 'Budget?', answer: '500 USD' }, { question: 'Launch date?', answer: '1 June' }];
    expect(parseReply(filled)).toEqual(want);
    expect(parseReply(filled.replace(/^/gm, '> ').replace(/\n/g, '\r\n'))).toEqual(want);
    expect(parseReply(draft)).toEqual([]);
    expect(parseReply('just some text')).toEqual([]);
  });
  it('keeps numbered lists inside an answer and skips non-answers', () => {
    expect(parseReply('1. Pages?\nAnswer: these:\n1. Home\n2. Menu\n2. Budget?\nAnswer: not sure yet')).toEqual([
      { question: 'Pages?', answer: 'these:\n1. Home\n2. Menu' },
    ]);
  });
  it('merges generated lines without losing manual edits', () => {
    expect(mergeLines('A\nmine', ['A', 'B'], ['A', 'B', 'C'])).toBe('A\nC\nmine');
  });

  const item = (id: string, kind: Requirement['kind'], text: string, q: string | null): Requirement =>
    ({ id, kind, text, suggestedQuestion: q, evidence: null, category: null, explanation: null, sourceKind: null, sourceText: null });
  const state = (): ReplyState => ({
    requirements: [item('r1', 'CONFIRMED', 'Home page', null), item('r2', 'UNCLEAR', 'Modern site.', 'What is modern?'), item('r3', 'MISSING', 'Budget', 'Budget?'), item('r4', 'MISSING', 'Domain and hosting', 'Who hosts?')],
    questions: [{ id: 'q2', question: 'What is modern?', requirementId: 'r2' }, { id: 'q3', question: 'Reworded budget question', requirementId: 'r3' }, { id: 'q4', question: 'Who hosts?', requirementId: 'r4' }, { id: 'q5', question: 'Own question?', requirementId: null }],
    brief: { overview: '', confirmed: 'Home page', pages: 'Home', deliverables: 'Mine', responsibilities: '', constraints: 'No popups', deadlines: '', unresolved: 'Budget (missing)\nMy note' },
    checklist: [{ id: 'c1', title: 'Home page', done: true, auto: true }, { id: 'c2', title: 'Manual', done: false, auto: false }],
  });
  let n = 0;
  const id = () => `new${n++}`;

  it('resolves items (also with an edited question), fills the brief and keeps manual content', () => {
    const r = applyAnswers(state(), [{ question: 'What is modern?', answer: 'Like Apple' }, { question: 'Reworded budget question', answer: '500' }], null, id);
    expect(r.requirements.filter((x) => x.kind === 'CONFIRMED').map((x) => x.text)).toEqual(['Home page', 'Modern site → Like Apple', 'Budget: 500']);
    expect(r.brief.constraints).toBe('No popups\nBudget: 500');
    expect(r.brief.deliverables).toBe('Mine');
    expect(r.brief.unresolved).toContain('My note');
    expect(r.questions.map((q) => q.id)).toEqual(['q4', 'q5']);
    expect(r.checklist.slice(0, 2)).toEqual(state().checklist);
    expect(r.checklist).toHaveLength(4);
    expect(r.note).toContain('2 item(s) resolved, 1 still open');
  });
  it('is idempotent and lets the client change an answer', () => {
    const a = [{ question: 'Reworded budget question', answer: '500' }, { question: 'Own question?', answer: 'Yes' }];
    const one = applyAnswers(state(), a, null, id);
    const two = applyAnswers(one, a, null, id);
    expect(two.requirements).toEqual(one.requirements);
    expect(two.checklist).toEqual(one.checklist);
    const three = applyAnswers(two, [{ question: 'Reworded budget question', answer: '900' }], null, id);
    expect(three.brief.constraints).toBe('No popups\nBudget: 900');
    expect(three.brief.confirmed).not.toContain('500');
    expect(three.checklist.filter((c) => c.title.startsWith('Budget')).map((c) => c.title)).toEqual(['Budget: 900']);
  });
  it('accepts AI resolutions only with evidence from an answer', () => {
    const none = { deliverables: [], responsibilities: [], constraints: [], deadlines: [] };
    const r = applyAnswers(state(), [{ question: 'Budget?', answer: '500 and I host it myself' }], {
      resolved: [{ id: 'r4', answer: 'x', evidence: 'I host it myself' }, { id: 'r2', answer: 'x', evidence: 'invented' }], brief: none }, id);
    expect(r.requirements.map((x) => x.kind)).toEqual(['CONFIRMED', 'UNCLEAR', 'CONFIRMED', 'CONFIRMED']);
  });
});
