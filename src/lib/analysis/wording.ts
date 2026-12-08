/** How a piece of a client's message is meant. Only `plain` wording can be confirmed as something the client wants. */
export type Mood = 'plain' | 'negated' | 'tentative' | 'question';
export interface Clause { start: number; end: number; text: string; mood: Mood }
/** A sentence or chat line. `ignored` lines are chat system notes, or text that tries to instruct the analyser. */
export interface Statement { start: number; end: number; text: string; ignored: boolean; clauses: Clause[] }

export const VAGUE = /\b(modern|user[- ]friendly|fast(?! food)|quick(?:ly)?|simple|asap|as soon as possible|professional|secure|clean|easy|intuitive|nice|attractive|beautiful|premium|affordable|soon|urgent(?:ly)?|sleek|trendy|eye[- ]catching|robust|scalable|stylish|elegant|minimal(?:ist)?|classy|fancy|pretty(?! much)|cool|engaging|seamless|smooth|unique|high[- ]quality|top[- ]quality|state[- ]of[- ]the[- ]art|cutting[- ]edge|powerful|lightweight|cheap|flexible|reasonable|good (?:price|seo)|immediately|right away|at the earliest|jaldi|fun|co[sz]y|(?<=budget is )(?:small|low|tight|limited)|a few (?:days|weeks|months|pages)|etc|and so on)\b/gi;
/** Vague words about time: they all need the same answer, a date. */
export const WHEN = /^(asap|as soon as possible|soon|quickly|urgent(ly)?|immediately|right away|at the earliest|jaldi|a few (days|weeks|months))$/i;
/** "Make it playful", "it should feel warm": an opinion, whatever the word is. */
export const FEELING = /\b(?:make it|(?:should|must|has to|needs? to) (?:feel|look))\s+(?:(?:more|very|really|a bit)\s+)?(\p{L}[\p{L}-]+)(?=\s*(?:[.!?,]|$)|\s+and\b)/iu;
export const isVague = (s: string) => s.search(VAGUE) >= 0 || FEELING.test(s);

const MONTH = '(?:january|february|april|june|july|august|september|october|november|december)';
const SHORT = '(?:jan|feb|mar|march|apr|may|jun|jul|aug|sept?|oct|nov|dec)';
/** An amount, not just the word "budget". */
export const MONEY = /(budget|price|₹|\$|€|£|\b(usd|inr|eur|gbp|rs)\b).*\d|\d\s*(k\b|usd|inr|eur|gbp|rs\b|dollars|rupees|euros?|pounds|₹|€|£)/i;
/** A date or a definite length of time, not just the word "launch". */
export const TIME = new RegExp([
  '\\b(?:by|before|until) (?:the |next |this |end |mon|tue|wed|thu|fri|sat|sun|\\d|diwali|christmas|new year|easter|eid|holi|pongal|onam)',
  '\\b(?:\\d+|one|two|three|four|five|six|eight|ten|twelve) (?:days|weeks?|months?)\\b',
  '\\b(?:next|this|within a|in a|end of(?: the)?) (?:week|month|year)\\b',
  `\\b${MONTH}\\b`, '\\b(?:by|in|until|before|end of) (?:march|may)\\b', `\\b${SHORT} \\d`, `\\d(?:st|nd|rd|th)? ${SHORT}\\b`,
  // 12/3 or 12/3/2026 or 2026-03-12, but not 24/7 and not "10-12 photos".
  '\\b(?!24/7)\\d{1,2}/\\d{1,2}(?:/\\d{2,4})?\\b', '\\b\\d{1,4}-\\d{1,2}-\\d{1,4}\\b',
].join('|'), 'i');

export const UNSURE = /\b(not sure|unsure|don['’]?t know|do not know|no idea|undecided|not decided|haven['’]?t decided)\b/i;
export const NEGATED = /\b(no(?! (?:later|more|less) than)|not(?! (?:later|more|only))|nothing|without|never|skip|exclude|except)\b|n['’]t\b/i;
/** The client does not want it, as opposed to "we don't have a logo yet". */
export const REJECTED = /\b(do(es)?( not|n['’]t) (need|want|include|add)|not (needed|required|necessary)|no (need|longer)|without|with no|skip|exclude|except|remove|drop)\b|^\W*(and |but |so |please )*(no|not)\b/i;
const TENTATIVE = /\b(might|maybe|perhaps|possibly|probably|eventually|some ?day|thinking (of|about)|considering|would be nice|nice to have|if possible|optional(ly)?|in (the )?future|(?<!no )(?<!not )later)\b/i;
/** "Can you add a blog?" and "How much for a site with a blog?" are wishes. Other questions are only questions. */
const WISH_QUESTION = /^\W*((hi|hello|hey)\W+)?((can|could|would|will) (you|we|it|the|there)\b.*\b(add|include|build|make|create|design|have|need|finish|deliver|launch|ready|done|by|before)\b|how much\b.*\b(for|with)\b)/i;

/** "[10:24, 12/3/2026] Ravi: " and "12/03/2026, 10:24 pm - Ravi: ". The date belongs to the chat app, not to the project. */
const CHAT = /^[\u200e\u200f\s]*(?:\[[^\]\n]*\d{1,2}[:.]\d{2}[^\]\n]*\]\s*|\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4},?\s+\d{1,2}[:.]\d{2}(?::\d{2})?(?:[\s\u202f]*[ap]\.?m\.?)?\s*-\s*)(?:[^:\n]{1,40}:\s*)?/i;
const SYSTEM = /^\W*(<media omitted>|(image|video|audio|sticker|document) omitted|this message was deleted|messages and calls are end-to-end encrypted)/i;
/** Text that talks to the analyser is not a project requirement. */
const INSTRUCTION = /\b(ignore|disregard|forget|override)\b.{0,40}\b(instructions?|rules|prompts?)\b|\bmark\b.{0,120}\bas confirmed\b|^\W*system\s*:/i;

const SPLIT = /[;,]\s+(?:(?:and|but)\s+)?|\s+but\s+|\s+[-–—]\s+|\s+and\s+(?=(?:it|we|i|you|my|our|they|must|should|launch|need|want|maybe|perhaps|possibly|no|not|please|budget)\b)|\s+(?=(?:without|except|with no)\b)/gi;
/** Nothing but a name: it continues the list before it. */
const VERB = /\b(is|are|was|be|am|can|could|should|must|will|would|might|do|does|have|has|need|needs|want|wants|include|includes|add|make|keep|launch|finish|it|we|i|you|they|just|only)\b/i;

export function clausesOf(text: string, offset = 0): Clause[] {
  const cuts: [number, number][] = [];
  let from = 0;
  for (const m of text.matchAll(SPLIT)) { cuts.push([from, m.index]); from = m.index + m[0].length; }
  cuts.push([from, text.length]);
  const question = /\?\W*$/.test(text) && !WISH_QUESTION.test(text);
  const out: Clause[] = [];
  for (const [a, b] of cuts) {
    const raw = text.slice(a, b), t = raw.trim();
    if (!t) continue;
    const start = offset + a + raw.indexOf(t), first = out[0]?.mood;
    let mood: Mood = TENTATIVE.test(t) || UNSURE.test(t) ? 'tentative' : NEGATED.test(t) ? 'negated' : question ? 'question' : 'plain';
    // "We might want a blog, a shop" and "No blog, shop or login": the first words count for the whole list.
    if (mood === 'plain' && out.length && !VERB.test(t) && out.every((c) => c.mood === first) && (first === 'tentative' || (first === 'negated' && !/^(an?|the|some)\b/i.test(t)))) mood = first;
    out.push({ start, end: start + t.length, text: t, mood });
  }
  return out;
}

// One request is read many times in a row, so the last result is kept.
let last: { source: string; statements: Statement[] } | null = null;
export function statementsOf(source: string): Statement[] {
  if (last?.source === source) return last.statements;
  const out: Statement[] = [];
  for (const line of source.matchAll(/[^\n]+/g)) {
    const skip = line[0].match(CHAT)?.[0].length ?? 0;
    for (const m of line[0].slice(skip).matchAll(/\S.*?(?:[.!?]+(?=\s)|$)/g)) {
      const text = m[0].trim(), start = line.index + skip + m.index;
      if (text) out.push({ start, end: start + text.length, text, ignored: SYSTEM.test(text) || INSTRUCTION.test(text), clauses: clausesOf(text, start) });
    }
  }
  last = { source, statements: out };
  return out;
}
