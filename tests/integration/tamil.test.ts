import { beforeAll, describe, expect, it } from 'vitest';
import { languageOf } from '@/lib/analysis/tamil';
import { briefMarkdown } from '@/lib/analysis/export';
import * as analyzer from '@/services/analyzer';
import * as projects from '@/services/projects';
import { getProject } from '@/services/repo';
import { signUp } from '@/services/users';
import type { SessionUser } from '@/types';

/** From a message in Tamil or Tanglish to questions in the same language and a brief in English, through the real services. */
const REQUESTS = {
  tanglish: 'Vanakkam, enga bakery ku oru azhagana website venum. Home page, menu page irukkanum. Customers cake order pannanum. Blog vendam. Seekiram mudikkanum.',
  ta: 'எங்கள் பேக்கரிக்கு ஒரு அழகான வலைத்தளம் வேண்டும். முகப்பு பக்கம், மெனு பக்கம் வேண்டும். வலைப்பூ வேண்டாம். சீக்கிரம் முடிக்க வேண்டும்.',
};
let dev: SessionUser;
beforeAll(async () => { dev = (await signUp({ name: 'tara', email: 'tara@tamil.dev', password: 'password1', role: 'DEVELOPER' })) as SessionUser; });

describe.each(Object.entries(REQUESTS))('a request in %s', (language, text) => {
  let id: string;
  const state = () => analyzer.getAnalyzer(id, dev);
  beforeAll(async () => {
    id = (await projects.createProject(dev, { title: 'Bakery', category: 'Website', clientName: 'Meena R', clientEmail: 'meena@tamil.dev' })).id;
    await analyzer.runAnalysis(id, dev, text);
  });

  it('gives an English brief with quotes in the client’s exact words', async () => {
    const s = await state();
    expect(s.brief.confirmed.split('\n')).toEqual(expect.arrayContaining(['Website for our bakery', 'Home page', 'Menu page', 'No blog']));
    expect(s.brief.constraints).toContain('No blog');
    for (const r of s.requirements) if (r.evidence) expect(text).toContain(r.evidence);
    expect(Object.values(s.brief).join('\n').replace(/“[^”]*”/g, '')).not.toMatch(/\p{Script=Tamil}/u);
  });
  it('saves the questions and the draft in the client’s language, with English beside them', async () => {
    const s = await state();
    expect(s.questions.length).toBeGreaterThan(4);
    for (const q of s.questions) { expect(languageOf(q.question), q.question).toBe(language); expect(q.english, q.question).toBeTruthy(); }
    expect(s.questions.find((q) => /budget/i.test(q.english!))?.priority).toBe('high');
    expect(languageOf(s.draftMessage)).toBe(language);
  });
  it('keeps the English version until the question is rewritten', async () => {
    const s = await state(), [first, second] = s.questions;
    await analyzer.saveQuestions(id, dev, { items: s.questions.map(({ id, question }) => ({ id, question: id === first!.id ? 'A new question?' : question })), draftMessage: s.draftMessage, draftAuto: s.draftAuto }, s.versions.questions);
    const now = await state();
    expect(now.questions[0]!.english).toBeUndefined();
    expect(now.questions[1]!.english).toBe(second!.english);
  });
  it('reads the answers back into the English brief', async () => {
    const q = (await state()).questions.find((x) => /budget/i.test(x.english ?? ''))!;
    const s = await analyzer.applyReply(id, dev, `1. ${q.question}\n${language === 'ta' ? 'பதில் / Answer: 25 ஆயிரம் ரூபாய்' : 'Answer: 25 aayiram rupees'}`);
    expect(s.brief.constraints).toContain('Budget: 25 thousand rupees');
    expect(s.questions.some((x) => x.id === q.id)).toBe(false);
    const p = await getProject(id, dev);
    const file = briefMarkdown({ title: p.title, client: p.clientName, request: p.originalRequest, brief: p.brief, checklist: p.checklist, awaiting: [], questions: p.questions });
    expect(file.split('## Questions still open')[1]).toMatch(/Who will|launch|What/);
    expect(file.split('## Questions still open')[1]!.replace(/“[^”]*”/g, '')).not.toMatch(/\p{Script=Tamil}/u);
  });
});
