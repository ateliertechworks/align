import type { Brief, ChecklistItem, Question, Requirement } from '@/types';
import { backed, hasEvidence } from '../ai/evidence';
import type { RawReply } from '../ai/schema';
import { key, lines, uniqueBy } from '../utils';
import { LATER_LINES } from './talk';
import { isTamilAnswer, languageOf, toEnglish, unknownIn } from './tamil';
import { statementsOf } from './wording';

export interface Answer { question: string; answer: string }

const NOT_AN_ANSWER =
  /^(not sure|unsure|no idea|(i )?(don'?t|do not) know|tbd|tbc|to be (confirmed|decided)|later|asap|as soon as possible|soon|quickly|urgent(ly)?|maybe|perhaps|probably|will (tell|let) you( know)?( later)?|theriyala|theriyathu|(apram|appuram|later) (solren|sollren|solrom)|தெரியவில்லை|தெரியல|தெரியாது|(பிறகு|அப்புறம்) (சொல்கிறேன்|சொல்றேன்)|-+|\?+)( yet)?[.!?]*$/i;

const ANSWER = /(?:answer|பதில்|bathil)\s*:/i;
/** Reads "N. question ... Answer: ..." blocks, also when quoted ("> ") by an email app. */
export function parseReply(text: string): Answer[] {
  const clean = text.replace(/\r\n?/g, '\n').replace(/^(?:[ \t]*>)+[ \t]?/gm, '').split('\n').filter((l) => !LATER_LINES.includes(l.trim())).join('\n');
  const blocks: string[] = [];
  for (const part of clean.split(/\n(?=[ \t]*\d+[.)]\s)/)) {
    // A numbered list inside an answer has no "Answer:" of its own, so it belongs to the block above.
    if (ANSWER.test(part) || !blocks.length) blocks.push(part);
    else blocks[blocks.length - 1] += '\n' + part;
  }
  return blocks.flatMap((b) => {
    const m = b.match(/^\s*\d+[.)]\s*([\s\S]*?)\s*(?:பதில்\s*\/\s*Answer|Answer|பதில்|Bathil)\s*:\s*([\s\S]*)$/i);
    const question = m?.[1]?.replace(/\s+/g, ' ').trim();
    const answer = m?.[2]?.replace(/\s*\n\s*(thanks|thank you|nandri|நன்றி)[!.]?\s*$/i, '').trim();
    if (!question || !answer || /^(thanks|nandri|நன்றி)!?$/i.test(answer) || NOT_AN_ANSWER.test(answer.replace(/’/g, "'"))) return [];
    return [{ question, answer }];
  });
}

/** Refreshes generated lines while keeping lines the developer added and removals they made. */
export function mergeLines(current: string, before: string[], after: string[]) {
  const cur = lines(current), curKeys = new Set(cur.map(key)), beforeKeys = new Set(before.map(key));
  const kept = after.filter((l) => !beforeKeys.has(key(l)) || curKeys.has(key(l)));
  const manual = cur.filter((l) => !beforeKeys.has(key(l)));
  return uniqueBy([...kept, ...manual], key).join('\n');
}

const flat = (s: string) => s.replace(/\s*\n\s*/g, '; ');
const clarifiedText = (kind: string, source: string, answer: string) =>
  kind === 'MISSING' ? `${source}: ${flat(answer)}` : `${source.replace(/[.!?]$/, '')} → ${flat(answer)}`;
export const confirmedLines = (r: Requirement[]) => r.filter((x) => x.kind === 'CONFIRMED').map((x) => x.text);
export const unresolvedLines = (r: Requirement[]) => [
  ...r.filter((x) => x.kind === 'UNCLEAR').map((x) => `${x.text} (unclear)`),
  ...r.filter((x) => x.kind === 'MISSING').map((x) => `${x.text} (missing)`),
];
export function overviewOf(r: Requirement[]) {
  const n = (k: string) => r.filter((x) => x.kind === k).length;
  return `${n('CONFIRMED')} requirement(s) confirmed, ${n('UNCLEAR')} need clarification and ${n('MISSING')} detail(s) are still missing.`;
}

/**
 * The brief is in English, so a Tamil answer is translated: by the AI when its version says the same, otherwise from the word list.
 * When words are missing from the list, the client's own words stay. Better untranslated than wrong.
 */
function inEnglish(answer: string, ai: string | undefined): string {
  if (/^\s*(illa|illai|vendam|venam|இல்லை|இல்ல|வேண்டாம்)[.!]?\s*$/i.test(answer)) return 'No';
  if (/^\s*(aama?a?m?|ஆமாம்?|ஆம்)[.!]?\s*$/i.test(answer)) return 'Yes';
  if (!isTamilAnswer(answer)) return answer;
  const claim = ai && languageOf(ai) === 'en' ? backed(ai, answer, answer) : null;
  if (claim?.exact) return ai!;
  return unknownIn(answer) ? answer : toEnglish(answer).replace(/^(Budget|Deadline): /, '') || answer;
}

type Section = 'responsibilities' | 'deadlines' | 'constraints';
const sectionFor = (item: string): Section =>
  /domain|hosting|content|brand|asset|logo|photo/i.test(item) ? 'responsibilities'
    : /deadline|launch|date|timeline/i.test(item) ? 'deadlines' : 'constraints';

export interface ReplyState { requirements: Requirement[]; questions: Question[]; brief: Brief; checklist: ChecklistItem[] }

/**
 * Applies client answers to the current analysis. Pure: no database, no AI.
 * Answers only ever resolve items. They never create new unclear ones, so this cannot loop.
 */
export function applyAnswers(state: ReplyState, answers: Answer[], ai: RawReply | null, newId: () => string) {
  const before = state.requirements;
  const reqs = before.map((r) => ({ ...r }));
  const brief = { ...state.brief };
  const checklist = state.checklist.map((c) => ({ ...c }));
  const addLine = (s: keyof Brief, l: string) => {
    if (!lines(brief[s]).some((x) => key(x) === key(l))) brief[s] = [brief[s].trimEnd(), l].filter(Boolean).join('\n');
  };

  const resolve = (r: Requirement, question: string | null, answer: string, evidence: string) => {
    const old = r.text;
    const sourceKind = r.sourceKind ?? r.kind, sourceText = r.sourceText ?? r.text;
    const again = r.kind === 'CONFIRMED';
    Object.assign(r, {
      kind: 'CONFIRMED', category: 'Clarified', evidence, explanation: null, sourceKind, sourceText,
      suggestedQuestion: question, text: clarifiedText(sourceKind, sourceText, inEnglish(answer, ai?.resolved.find((x) => x.id === r.id)?.answer)),
    });
    if (again) {
      // The client changed an earlier answer: replace the old wording wherever it was used.
      for (const s of ['constraints', 'responsibilities', 'deadlines'] as const) {
        brief[s] = brief[s].split('\n').map((l) => (key(l) === key(old) ? r.text : l)).join('\n');
      }
      for (const c of checklist) if (c.auto && key(c.title) === key(old)) c.title = r.text;
    } else if (sourceKind === 'MISSING') addLine(sectionFor(sourceText), r.text);
  };

  const answeredQuestions = new Set<string>();
  for (const { question, answer } of answers) {
    const k = key(question), english = state.questions.find((q) => key(q.question) === k)?.english ?? question;
    const asked = state.questions.filter((q) => key(q.question) === k);
    asked.forEach((q) => answeredQuestions.add(q.id));
    const linked = before.filter((r) => asked.some((q) => q.requirementId === r.id)).map((r) => key(r.suggestedQuestion ?? ''));
    const hits = reqs.filter((r) => {
      const own = key(r.suggestedQuestion ?? '');
      return own !== '' && (own === k || linked.includes(own)) && (r.kind !== 'CONFIRMED' || r.sourceKind !== null);
    });
    for (const r of hits) if (r.kind !== 'CONFIRMED' || r.evidence !== answer) resolve(r, question, answer, answer);
    if (!hits.length) {
      // A question the developer added by hand. Keep the answer instead of losing it.
      reqs.push({
        id: newId(), kind: 'CONFIRMED', category: 'Clarified', text: clarifiedText('UNCLEAR', english, inEnglish(answer, undefined)), evidence: answer,
        explanation: null, suggestedQuestion: question, sourceKind: 'UNCLEAR', sourceText: english,
      });
    }
  }

  // Items the AI found to be settled indirectly. The quote must be inside one saved answer.
  const cited = (e: string) => answers.some((a) => hasEvidence(e, a.answer));
  for (const x of ai?.resolved ?? []) {
    const r = reqs.find((q) => q.id === x.id && q.kind !== 'CONFIRMED');
    if (r && cited(x.evidence)) resolve(r, r.suggestedQuestion, x.evidence, x.evidence);
  }
  for (const s of ['deliverables', 'responsibilities', 'constraints', 'deadlines'] as const) {
    for (const x of ai?.brief[s] ?? []) {
      // As for the request: the quoted answer must say what the line says, and say it firmly.
      const claim = answers.map((a) => backed(x.text, x.evidence, a.answer)).find(Boolean);
      if (claim && (claim.exact || claim.related) && statementsOf(x.evidence).every((s) => s.clauses.every((c) => c.mood !== 'tentative'))) addLine(s, claim.text);
    }
  }

  const open = new Set(reqs.filter((r) => r.kind !== 'CONFIRMED').map((r) => r.id));
  const questions = state.questions.filter((q) => !answeredQuestions.has(q.id) && (!q.requirementId || open.has(q.requirementId)));
  brief.overview = overviewOf(reqs);
  brief.confirmed = mergeLines(brief.confirmed, confirmedLines(before), confirmedLines(reqs));
  brief.unresolved = mergeLines(brief.unresolved, unresolvedLines(before), unresolvedLines(reqs));

  // Only add what is new, so an item the developer deleted does not come back.
  const known = new Set([...checklist.map((c) => key(c.title)), ...confirmedLines(before).map(key)]);
  for (const r of reqs) {
    const wasClarified = before.find((b) => b.id === r.id)?.kind === 'CONFIRMED';
    if (r.kind === 'CONFIRMED' && !wasClarified && !known.has(key(r.text))) checklist.push({ id: newId(), title: r.text, done: false, auto: true });
  }
  const openBefore = before.filter((r) => r.kind !== 'CONFIRMED').length;
  const note = `Updated from the client’s reply: ${openBefore - open.size} item(s) resolved, ${open.size} still open.`;
  return { requirements: reqs, questions, brief, checklist, note };
}
