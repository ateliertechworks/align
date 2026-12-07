import { namedParts, NEGATED, partsIn } from '../analysis/site-parts';
import type { RawAnalysis } from './schema';

const VAGUE = /\b(modern|user[- ]friendly|fast|quick(?:ly)?|simple|asap|as soon as possible|professional|secure|clean|easy|intuitive|nice|attractive|beautiful|premium|affordable|soon|urgent(?:ly)?)\b/gi;
const WHEN = /^(asap|as soon as possible|soon|quickly|urgent(ly)?)$/i;
const ASK = /\b(needs?|wants?|should|must|include|add|have|looking for|would like|require|page|login|payment|booking|contact|gallery|blog|shop|cart|dashboard)\b/i;
/** An amount, not just the word "budget". */
const MONEY = /(budget|price|₹|\$|€|£|\b(usd|inr|eur|gbp|rs)\b).*\d|\d\s*(k\b|usd|inr|eur|gbp|rs\b|dollars|rupees|euros?|pounds|₹|€|£)/i;
/** A date or a length of time, not just the word "launch". */
const TIME =
  /\b(by (the |next |this |end |mon|tue|wed|thu|fri|sat|sun|\d)|(\d+|one|two|three|four|five|six|eight|ten|twelve|a few) (days|weeks?|months?)|(next|this|within a|in a|end of (the )?) ?(week|month|year)|january|february|april|june|july|august|september|october|november|december)\b|\b(by|in|until|before|end of) (march|may)\b|\b(march|may) \d|\d(st|nd|rd|th)? (march|may)\b|\d{1,2}[/-]\d{1,2}/i;
const UNSURE = /\b(not sure|unsure|don['’]?t know|do not know|no idea|undecided|not decided|haven['’]?t decided)\b/i;

/** "No blog", an amount or a date is a limit, not something to deliver. */
const isLimit = (s: string) => (NEGATED.test(s) || MONEY.test(s) || TIME.test(s)) && partsIn(s).length === 0;
const category = (s: string) =>
  isLimit(s) ? 'Limits' : /pay/i.test(s) ? 'Payments'
    : /page|home|about|contact|gallery|blog/i.test(s) ? 'Pages'
      : /login|account|sign|booking|cart|search|order/i.test(s) ? 'Features' : 'General';

const CHECKS: [RegExp, string, string, string][] = [
  [MONEY, 'Budget', 'Sets scope and what can be delivered.', 'What budget range should I plan for?'],
  [TIME, 'Deadline', 'Affects planning and priorities.', 'Is there a fixed launch date or deadline?'],
  [/\bpages?\b/i, 'Number of pages', 'Decides how much there is to design and build.', 'How many pages do you need, and which ones?'],
  [/definition of done|(done|finished|complete) (when|once|if)|acceptance/i, 'Definition of done', 'Without it, nobody can say when the work is finished.', 'What must be working for you to call this project finished?'],
  [/domain|hosting|\bhost/i, 'Domain and hosting', 'Someone must own and pay for them.', 'Who will provide the domain and hosting?'],
  [/logo|brand|content|copy|photos?|images?/i, 'Content and branding assets', 'Delays are common when assets arrive late.', 'Who will supply the logo, text and images, and by when?'],
  [/react|wordpress|shopify|wix|php|next\.?js|stack|platform/i, 'Preferred technology', 'Impacts cost and future maintenance.', 'Do you have a technology or platform preference?'],
];

/** Says something about one of the checked topics (other than pages, which are read separately). */
const isFact = (s: string) => CHECKS.some(([re, item]) => item !== 'Number of pages' && re.test(s));

/** The rule-based analyser. No AI involved: used live in the browser, and on the server when no AI answers (labelled as such). */
export function ruleAnalysis(text: string): RawAnalysis {
  const sentences = text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter((s) => s.length > 3);
  const confirmed: RawAnalysis['confirmed'] = [];
  const unclear: RawAnalysis['unclear'] = [];
  const seen = new Set<string>();
  const known = (s: string) => !UNSURE.test(s) && (!s.endsWith('?') || ASK.test(s));
  for (const s of sentences) {
    const vague = s.match(VAGUE) ?? [];
    for (const word of vague) {
      if (seen.has(word.toLowerCase())) continue;
      seen.add(word.toLowerCase());
      unclear.push({
        requirement: `Meaning of “${word}”`, evidence: word,
        explanation: `“${word}” means something different to each person, so it cannot be built or checked yet.`,
        question: WHEN.test(word) ? `What date do you have in mind for “${word}”?` : `What does “${word.toLowerCase()}” mean for you? Is there an example site you like?`,
      });
    }
    // A vague sentence can still name something definite: "a simple site with a contact form".
    if (vague.length) {
      for (const { part, evidence } of namedParts(s)) confirmed.push({ requirement: part.kind === 'page' ? `${part.label} page` : part.label, evidence, category: part.id === 'pay' ? 'Payments' : part.kind === 'page' ? 'Pages' : 'Features' });
      // So can "keep it simple, my budget is $500".
      for (const c of s.replace(/[.!?]$/, '').split(/,\s+|;\s*|\s+(?:and|but)\s+/)) if (!UNSURE.test(c) && partsIn(c).length === 0 && (MONEY.test(c) || TIME.test(c) || (!c.match(VAGUE) && isFact(c)))) confirmed.push({ requirement: c, evidence: c, category: category(c) });
    } else if (known(s) && (ASK.test(s) || isFact(s) || (isLimit(s) && /^no\b/i.test(s)))) confirmed.push({ requirement: s.replace(/[.!?]$/, ''), evidence: s, category: category(s) });
  }
  // What is not listed as missing must have been said, so questions and "not sure" do not count.
  const said = sentences.filter(known).join('\n');
  const missing = CHECKS.filter(([re]) => !re.test(said)).map(([, item, whyItMatters, question]) => ({ item, whyItMatters, question }));
  if (/payment/i.test(text) && !/stripe|razorpay|paypal|\bupi\b|gateway/i.test(text)) {
    missing.push({
      item: 'Payment provider', whyItMatters: '“Payment” is stated but no provider or method is.',
      question: 'Which payment provider and methods should be supported?',
    });
  }
  return {
    confirmed: confirmed.slice(0, 80), unclear: unclear.slice(0, 60), missing, questions: [],
    brief: {
      pages: confirmed.filter((c) => /Pages|Features/.test(c.category ?? '')).map((c) => ({ text: c.requirement, evidence: c.evidence })),
      deliverables: [], responsibilities: [], constraints: confirmed.filter((c) => c.category === 'Limits' && (MONEY.test(c.evidence) || !TIME.test(c.evidence))).map((c) => ({ text: c.requirement, evidence: c.evidence })),
      deadlines: sentences.filter((s) => known(s) && TIME.test(s)).map((s) => ({ text: s, evidence: s })),
    },
  };
}
