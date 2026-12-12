import { describe, expect, it } from 'vitest';
import { validateAnalysis } from '@/lib/ai/evidence';
import { analysisPrompt, ANALYSIS_PROMPT } from '@/lib/ai/prompts';
import { ruleAnalysis } from '@/lib/ai/rules';
import { analysisSchema } from '@/lib/ai/schema';
import { buildDraft } from '@/lib/analysis/draft';
import { findQuote } from '@/lib/analysis/highlight';
import { applyAnswers, parseReply, type ReplyState } from '@/lib/analysis/reply';
import { languageOf, requestInEnglish, toEnglish } from '@/lib/analysis/tamil';
import { statementsOf } from '@/lib/analysis/wording';
import { classifyRequest } from '@/lib/scope/match';
import { key } from '@/lib/utils';
import { BRIEF_KEYS, type Brief } from '@/types';

const analyse = (text: string) => validateAnalysis(ruleAnalysis(text), text);
const moods = (text: string) => statementsOf(text).flatMap((s) => s.clauses.map((c) => c.mood));

describe('language of a message', () => {
  it('knows Tamil, Tanglish and English', () => {
    expect(languageOf('எங்கள் கடைக்கு ஒரு வலைத்தளம் வேண்டும்')).toBe('ta');
    expect(languageOf('Kadai ku website venum, blog vendam')).toBe('tanglish');
    expect(languageOf('We need a modern website for our bakery')).toBe('en');
  });
  it('keeps English messages with Indian names and words English', () => {
    for (const t of ['We need a website for Namma Kadai in Madurai.', 'Launch the Pongal offer page, budget 2 lakh rupees.', 'Our shop Sari Palace sells saris. Add a menu.', 'Build an app for Anna Nagar and Velachery. Illa Café is the client.', 'Apple style website with a formula page. A super shop for mass orders, faster than now.', 'La Casa needs a site. En suite rooms, spa and menu.'])
      expect(languageOf(t), t).toBe('en');
  });
});

describe('meaning of Tamil and Tanglish', () => {
  it('puts the meaning in English word order', () => {
    expect(toEnglish('enga bakery ku website venum')).toBe('Website for our bakery');
    expect(toEnglish('வாடிக்கையாளர்கள் பொருட்களை வாங்க வேண்டும்')).toBe('Customers can buy products');
    expect(toEnglish('Plots sell panna oru website venum')).toBe('Website to sell plots');
  });
  it('tells wishes, refusals, possibilities and questions apart', () => {
    expect(moods('Gallery venum. Blog vendam. Shop irundha nalla irukkum. Budget evlo aagum?')).toEqual(['plain', 'negated', 'tentative', 'question']);
    expect(moods('கேலரி வேண்டும். வலைப்பூ வேண்டாம். கடை ஒருவேளை பிறகு சேர்க்கலாம்.')).toEqual(['plain', 'negated', 'tentative']);
  });
  it('counts a refusal at the end for the whole list', () => {
    expect(analyse('Website venum. Blog, shop, login vendam.').confirmed.filter((c) => c.category === 'Limits').map((c) => c.text)).toEqual(['No blog', 'No shop', 'No login']);
  });
  it('asks about words it does not know instead of guessing', () => {
    const a = analyse('வலைத்தளம் வேண்டும். கிண்ணாரம் வேண்டும்.');
    expect(a.confirmed.map((c) => c.text)).toEqual(['Website']);
    expect(a.unclear[0]).toMatchObject({ text: 'Client’s words, not translated: “கிண்ணாரம் வேண்டும்”', evidence: 'கிண்ணாரம் வேண்டும்' });
  });
  it('finds contradicting budgets and dates', () => {
    expect(analyse('Website venum. Budget 30 aayiram. Illa, budget 50 aayiram.').unclear.map((u) => u.text)).toContain('Budget');
    expect(analyse('Website venum. Budget 20 ayiram. Budget 20000 rupees.').unclear.map((u) => u.text)).not.toContain('Budget');
  });
  it('does not break Tamil words when comparing texts', () => {
    expect(key('படம்')).not.toBe(key('பாடம்'));
    // The same vowel, stored as one sign and as two.
    expect(findQuote('எங்கள் ஹோட்டல்', 'ஹோட்டல்'.normalize('NFD'))).not.toBeNull();
  });
});

describe('questions for the client', () => {
  it('are in the language of the client, with an English version for the developer', () => {
    for (const [text, lang] of [['Kadai ku azhagana website venum', 'tanglish'], ['கடைக்கு அழகான வலைத்தளம் வேண்டும்', 'ta']] as const) {
      const a = analyse(text), all = [...a.unclear, ...a.missing].map((x) => x.question);
      expect(all.length).toBeGreaterThan(4);
      for (const q of all) { expect(languageOf(q), q).toBe(lang); expect(a.english[q], q).toBeTruthy(); expect(a.english[q]).toMatch(/^[^“]*\b(what|who|how|which|is|do|should|can)\b/i); }
    }
    expect(analyse('We need a modern website').english).toEqual({});
  });
  it('fill a draft in the same language, and the answered draft can be read back', () => {
    for (const text of ['Kadai ku website venum', 'கடைக்கு வலைத்தளம் வேண்டும்', 'We need a website']) {
      const questions = analyse(text).missing.map((m) => m.question), draft = buildDraft('Priya Kumar', questions.map((question) => ({ question })));
      expect(languageOf(draft)).toBe(languageOf(text));
      let n = 0;
      expect(parseReply(draft.replace(/Answer: $/gm, () => `Answer: reply ${++n}`))).toEqual(questions.map((question, i) => ({ question, answer: `reply ${i + 1}` })));
    }
  });
});

describe('answers in Tamil', () => {
  const answer = (said: string) => {
    const question = 'Intha project ku unga budget evlo?';
    const state: ReplyState = {
      requirements: [{ id: 'r1', kind: 'MISSING', category: null, text: 'Budget', evidence: null, explanation: 'x', suggestedQuestion: question, sourceKind: null, sourceText: null }],
      questions: [{ id: 'q1', question, english: 'What budget range should I plan for?', requirementId: 'r1' }], checklist: [],
      brief: Object.fromEntries(BRIEF_KEYS.map((k) => [k, ''])) as Brief,
    };
    return applyAnswers(state, [{ question, answer: said }], null, () => 'n').requirements[0]!;
  };
  it('reach the brief in English, with the client’s own words as evidence', () => {
    expect(answer('30 aayiram kulla')).toMatchObject({ kind: 'CONFIRMED', text: 'Budget: up to 30 thousand', evidence: '30 aayiram kulla' });
    expect(answer('பட்ஜெட் 30 ஆயிரம் ரூபாய்').text).toBe('Budget: 30 thousand rupees');
    expect(answer('around 30k').text).toBe('Budget: around 30k');
    expect(answer('20 to 30k, talk to Azhagu Stores about it').text).toBe('Budget: 20 to 30k, talk to Azhagu Stores about it');
    expect(answer('illa').text).toBe('Budget: No');
  });
  it('stay as written when a word is not in the list', () => {
    expect(answer('மாமாவிடம் கேளுங்கள்').text).toBe('Budget: மாமாவிடம் கேளுங்கள்');
  });
  it('"I will tell you later" answers nothing', () => {
    expect(parseReply('1. Intha project ku unga budget evlo?\nAnswer: theriyala\n\n2. Ithu entha date kulla mudikkanum?\nAnswer: March 5')).toEqual([{ question: 'Ithu entha date kulla mudikkanum?', answer: 'March 5' }]);
  });
});

describe('an AI reading Tamil', () => {
  const text = 'Enga bakery ku website venum. Blog vendam. Customers cake order pannanum.';
  const raw = (confirmed: { requirement: string; evidence: string; category: string }[], missing: unknown[] = []) =>
    validateAnalysis(analysisSchema.parse({ confirmed, unclear: [], missing, questions: [], brief: { pages: [], deliverables: [], responsibilities: [], constraints: [], deadlines: [] } }), text);
  it('gets the extra language rules, and English requests get the old prompt', () => {
    expect(analysisPrompt('en')).toBe(ANALYSIS_PROMPT);
    expect(analysisPrompt('ta')).toContain('questionEnglish');
  });
  it('keeps a faithful translation', () => {
    expect(raw([{ requirement: 'Customers can order cakes', evidence: 'Customers cake order pannanum', category: 'Features' }]).confirmed[0]!.text).toBe('Customers can order cakes');
  });
  it('replaces invented names and numbers by what the quote says', () => {
    const a = raw([{ requirement: 'Customers can order cakes with Stripe', evidence: 'Customers cake order pannanum', category: 'Features' }, { requirement: '5 page website', evidence: 'Enga bakery ku website venum', category: 'General' }]);
    expect(a.confirmed.map((c) => c.text)).toEqual(['Customers can order cake', 'Website for our bakery']);
  });
  it('turns a refusal that was read as a wish around', () => {
    const a = raw([{ requirement: 'Blog', evidence: 'Blog vendam', category: 'Features' }]);
    expect(a.confirmed).toMatchObject([{ text: 'No blog', category: 'Limits' }]);
  });
  it('drops quotes the client never wrote', () => {
    expect(raw([{ requirement: 'Blog', evidence: 'I do not want a blog', category: 'Limits' }]).confirmed).toEqual([]);
  });
  it('asks in the client’s language even when the AI asked in English', () => {
    const a = raw([], [{ item: 'Budget', whyItMatters: 'Decides the scope.', question: 'What is your budget?' }]);
    expect(languageOf(a.missing[0]!.question)).toBe('tanglish');
    expect(a.english[a.missing[0]!.question]).toBe('What is your budget?');
  });
});

describe('Scope Guard with Tamil change requests', () => {
  const brief = { ...Object.fromEntries(BRIEF_KEYS.map((k) => [k, ''])), pages: 'Menu page\nContact page', confirmed: 'Photo gallery\nNo blog', constraints: 'No blog' } as Brief;
  it('reads the request in English word order', () => {
    expect(requestInEnglish('menu page la price add pannunga')).toBe('add price on menu page');
    expect(requestInEnglish('Please make the photo bigger')).toBe('Please make the photo bigger');
  });
  it('compares it with the signed brief', () => {
    expect(classifyRequest('gallery la photo maathunga', null, brief)).toMatchObject({ verdict: 'IN_BRIEF', line: 'Photo gallery' });
    expect(classifyRequest('கேலரி படத்தை மாற்றுங்கள்', null, brief)).toMatchObject({ verdict: 'IN_BRIEF', line: 'Photo gallery' });
    expect(classifyRequest('Oru blog add pannunga', null, brief)).toMatchObject({ verdict: 'NEW', line: 'No blog', excluded: true });
    expect(classifyRequest('online shop venum', null, brief)).toMatchObject({ verdict: 'NEW', line: null });
  });
});
