import { requestInEnglish } from '@/lib/analysis/tamil';
import { REJECTED } from '@/lib/analysis/wording';
import { pageName } from '@/lib/url/page-path';
import { lines } from '@/lib/utils';
import { BRIEF_KEYS, type Brief, type BriefKey, type ScopeCheck } from '@/types';

/**
 * Scope Guard: is a client's change request covered by the brief they signed?
 * Plain code, no AI, so the same request always gets the same answer, and the answer always shows its evidence:
 * the exact line of the signed brief that covers it (or that excludes it).
 */

/** "Overview" only counts items, and "Unresolved" was never agreed, so neither can cover a request. */
const AGREED: BriefKey[] = BRIEF_KEYS.filter((k) => k !== 'overview' && k !== 'unresolved');
/** Sections that say what gets built. Budgets, dates and who sends the photos are agreed too, but they are not features. */
const FEATURES: BriefKey[] = ['pages', 'deliverables', 'confirmed'];
const OBLIGATIONS: BriefKey[] = ['responsibilities', 'deadlines', 'constraints'];

/** Words that say how to change something, not what. They cannot prove that a request was agreed. */
const STOP = new Set(`a an the this that these those it its is are was be been am do does did have has had i we you they he she me us our my your their
  and or but if then than so as of to in on at by for with from into onto about over under above below near next beside behind between top bottom left right
  up down out off here there where when what which who how why all any each every some more most less few many much very really just only also too again
  please can could would should will shall must may might want wants need needs like love think make made change changes changing update put move use used
  show see look looks looking add adding added new another extra additional include integrate introduce create build set get give keep let try bit little
  big bigger biggest large larger small smaller smallest long longer short shorter high higher low lower bold bolder dark darker light lighter thing things
  page pages site website web section part area box button link text font colour color size style design layout space spacing mention mentioned form one two
  same different better nicer instead still now yet already currently maybe perhaps not no don dont isn doesn thank thanks hi hello hey ok okay yes`.split(/\s+/));

/** Different words for the same thing in a client's message and in a brief. */
const SAME: Record<string, string> = {
  photo: 'photo', picture: 'photo', pic: 'photo', image: 'photo', img: 'photo',
  pay: 'pay', payment: 'pay', checkout: 'pay', paypal: 'pay',
  book: 'book', booking: 'book', reserve: 'book', reservation: 'book',
  price: 'price', pricing: 'price', cost: 'price',
  enquiry: 'contact', inquiry: 'contact',
  subscribe: 'newsletter', subscription: 'newsletter',
  signup: 'sign', register: 'sign', registration: 'sign',
  shop: 'shop', store: 'shop', ecommerce: 'shop',
  event: 'event', calendar: 'event',
  phone: 'phone', telephone: 'phone', mobile: 'mobile',
};

function stem(w: string) {
  if (w.length > 4 && w.endsWith('ies')) return w.slice(0, -3) + 'y';
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith('ed')) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}
/** The words that carry meaning, in a form that matches across plurals and synonyms. */
export function terms(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.toLowerCase().replace(/['’]s\b/g, '').split(/[^\p{L}\p{M}\p{N}]+/u)) {
    if (raw.length < 2 || /^\d+$/.test(raw) || STOP.has(raw)) continue;
    const w = SAME[raw] ?? SAME[stem(raw)] ?? stem(raw);
    if (!STOP.has(w) && !out.includes(w)) out.push(w);
  }
  return out;
}

/** "Add a blog", "we also need a shop": the client asks for something more, not for a change to something agreed. */
const ADDING = /\b(add|adding|another|extra|additional|integrate|introduce|include|also (?:want|need|like)|(?:create|build|set up) (?:a|an|new)|(?:a|an) new)\b/i;
/** Where the new thing should go ("on the menu page") says nothing about whether the thing itself was agreed. */
const PLACE = /\b(?:on|in|at|to|under|below|above|next to|beside|near|inside|onto|into)\s+(?:the|our|my|each|every|this|that)?\s*[\p{L}-]+(?:\s+[\p{L}-]+)?\s+(?:page|section|screen|area|header|footer|menu bar)\b/giu;
/** The thing asked for: the words right after "add". "Add prices next to each cake" asks for prices. */
function addedThing(text: string) {
  const m = ADDING.exec(text);
  if (!m) return [];
  const rest = text.slice(m.index + m[0].length).replace(PLACE, ' ');
  const object = rest.split(/\b(?:next to|beside|near|below|above|under|on|in|at|to|for|with|so|because|that|which|where|when|if)\b|[.,;:!?]/i)[0] ?? '';
  return terms(object).slice(0, 3);
}

export interface Candidate { section: BriefKey; line: string; words: string[]; excludes: boolean; feature: boolean }
/** Every agreed line of a signed brief, one per item. A "Confirmed" line that is also a budget, date or duty is not a feature. */
export function candidates(brief: Brief): Candidate[] {
  const duties = new Set(OBLIGATIONS.flatMap((k) => lines(brief[k] ?? '')));
  return AGREED.flatMap((section) => lines(brief[section] ?? '').map((line) => ({
    section, line, words: terms(line), excludes: REJECTED.test(line), feature: FEATURES.includes(section) && !duties.has(line),
  })));
}

type Verdict = Omit<ScopeCheck, 'signedVersion'>;

/**
 * Compares one change request with a signed brief.
 * - A request to add something is In the brief only when every word of the thing asked for is in one agreed line.
 * - A request to change something agreed (a page, a feature) is In the brief when it names it, or was marked on its page.
 * - A line that rules something out ("No blog") makes the request a New request, with that line as evidence.
 */
export function classifyRequest(request: string, pagePath: string | null, brief: Brief): Verdict {
  // The signed brief is in English. A request in Tamil or Tanglish is compared by its English meaning.
  const text = requestInEnglish(request);
  const list = candidates(brief), said = terms(text), adding = ADDING.test(text);
  const page = pagePath ? terms(pageName(pagePath).replace(/\.\w+$|\/index$/g, '').replace(/[/_-]+/g, ' ')) : [];
  const hits = (c: Candidate, words: string[]) => words.filter((w) => c.words.includes(w)).length;

  // Something the client signed as excluded stays excluded, whatever else matches.
  const named = adding ? addedThing(text) : said;
  const excluded = list.filter((c) => c.excludes && hits(c, named.length ? named : said) > 0)
    .sort((a, b) => hits(b, said) - hits(a, said))[0];
  if (excluded) return { verdict: 'NEW', line: excluded.line, section: excluded.section, excluded: true };

  const agreed = list.filter((c) => c.feature && !c.excludes);
  let best: Candidate | undefined, score = 0;
  if (adding) {
    const thing = addedThing(text);
    for (const c of agreed) {
      const n = hits(c, thing);
      if (thing.length && n === thing.length && n > score) { best = c; score = n; }
    }
  } else {
    for (const c of agreed) {
      const n = hits(c, said) * 2 + hits(c, page);
      if (n > score) { best = c; score = n; }
    }
  }
  return best ? { verdict: 'IN_BRIEF', line: best.line, section: best.section, excluded: false } : { verdict: 'NEW', line: null, section: null, excluded: false };
}

/** True when the brief has something a client can sign: at least one agreed line. */
export const hasAgreedLines = (brief: Brief) => candidates(brief).length > 0;
/** Two briefs say the same thing, ignoring blank lines and spacing. */
export const sameBrief = (a: Brief, b: Brief) => BRIEF_KEYS.every((k) => lines(a[k] ?? '').join('\n') === lines(b[k] ?? '').join('\n'));
