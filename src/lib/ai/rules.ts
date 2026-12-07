import type { RawAnalysis } from './schema';

const VAGUE = /\b(modern|user[- ]friendly|fast|simple|asap|professional|secure|clean|easy|intuitive|nice|attractive|soon)\b/i;
const ASK = /\b(need|want|should|must|include|add|have|looking for|would like|require|page|login|payment|booking|contact|gallery|blog|shop|cart|dashboard)\b/i;
const TIME =
  /\b(deadline|launch|weeks?|months?|days?|by (the |next |this |end |mon|tue|wed|thu|fri|sat|sun|\d)|january|february|march|april|june|july|august|september|october|november|december)|\bmay \d|\d may\b|\d{1,2}[/-]\d{1,2}/i;

const category = (s: string) =>
  /pay/i.test(s) ? 'Payments'
    : /page|home|about|contact|gallery|blog/i.test(s) ? 'Pages'
      : /login|account|sign|booking|cart|search|order/i.test(s) ? 'Features' : 'General';

const CHECKS: [RegExp, string, string, string][] = [
  [/budget|₹|\$|€|£|\busd\b|\binr\b|price|\brs\b/i, 'Budget', 'Sets scope and what can be delivered.', 'What budget range should I plan for?'],
  [TIME, 'Deadline', 'Affects planning and priorities.', 'Is there a fixed launch date or deadline?'],
  [/domain|hosting|\bhost/i, 'Domain and hosting', 'Someone must own and pay for them.', 'Who will provide the domain and hosting?'],
  [/logo|brand|content|copy|photos?|images?/i, 'Content and branding assets', 'Delays are common when assets arrive late.', 'Who will supply the logo, text and images, and by when?'],
  [/react|wordpress|shopify|wix|php|next\.?js|stack|platform/i, 'Preferred technology', 'Impacts cost and future maintenance.', 'Do you have a technology or platform preference?'],
];

/** The prototype's rule-based analyser. No AI involved. Used only when no AI answers, and labelled as such. */
export function ruleAnalysis(text: string): RawAnalysis {
  const sentences = text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter((s) => s.length > 7);
  const confirmed: RawAnalysis['confirmed'] = [];
  const unclear: RawAnalysis['unclear'] = [];
  for (const s of sentences) {
    const vague = s.match(VAGUE)?.[0];
    if (vague) {
      unclear.push({
        requirement: s, evidence: s,
        explanation: `“${vague}” is subjective and can be read several ways.`,
        question: /asap|soon/i.test(vague)
          ? `What date do you have in mind for “${vague}”?`
          : `What does “${vague.toLowerCase()}” mean for you? Is there an example site you like?`,
      });
    } else if (ASK.test(s)) confirmed.push({ requirement: s.replace(/[.!?]$/, ''), evidence: s, category: category(s) });
  }
  const missing = CHECKS.filter(([re]) => !re.test(text)).map(([, item, whyItMatters, question]) => ({ item, whyItMatters, question }));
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
      deliverables: [], responsibilities: [], constraints: [],
      deadlines: sentences.filter((s) => TIME.test(s)).map((s) => ({ text: s, evidence: s })),
    },
  };
}
