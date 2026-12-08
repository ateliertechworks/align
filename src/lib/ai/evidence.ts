import { conflictsIn, PAGE_COUNT } from '../analysis/conflicts';
import { findQuotes } from '../analysis/highlight';
import { isVague, NEGATED, statementsOf, VAGUE, WHEN, type Clause, type Mood, type Statement } from '../analysis/wording';
import { key, uniqueBy } from '../utils';
import type { RawAnalysis } from './schema';

/** True only when the quote really is in the source text. */
export const hasEvidence = (quote: string, source: string) => findQuotes(source, quote).length > 0;

/** Words that only connect or label. They add no fact, so a claim may use them without a quote. */
const FILLER = new Set(('a an the and or of for to in on at by with from as is are be it its this that these their our my your his her we i you they them us me he she '
  + 'should must can could will would shall may has have had need needs want wants require requires required requirement include includes including provide provides support supports allow allows able ability '
  + 'website site web page pages section sections feature features function functionality system project product client customer customers user users visitor visitors people '
  + 'budget deadline launch date due limit amount total responsible responsibility deliverable deliverables there which who when where all any also only just up via through using use').split(' '));
const NUMBERS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const words = (s: string) => key(s.replace(/(\d)[,.](?=\d)/g, '$1')).split(' ').filter(Boolean).map((w) => (NUMBERS.includes(w) ? String(NUMBERS.indexOf(w)) : w));
/** "booking", "bookings" and "book" are the same word here; so are "ordering" and "order". */
const stem = (w: string) => (/^\d/.test(w) || w.length < 4 ? w : w.replace(/(ings?|ers?|ies|ed|es|s|y|e)$/, '') || w);
const content = (s: string) => words(s).filter((w) => !FILLER.has(w)).map(stem);

/**
 * A real quote is not enough: it must also say what the claim says. "Stripe checkout" is not backed by "payment system".
 * Returns the claim when every fact in it comes from the quoted sentence, and otherwise the client's own words.
 */
export function backed(claim: string, quote: string, source: string): { text: string; exact: boolean; related: boolean } | null {
  const at = findQuotes(source, quote);
  if (!at.length) return null;
  const around = statementsOf(source).filter((s) => at.some(([a, b]) => a < s.end && b > s.start)).map((s) => s.text).join(' ');
  const said = new Set(content(around)), quoted = new Set(content(quote)), facts = content(claim);
  // Numbers must be in the quote itself.
  const exact = facts.every((w) => (/^\d/.test(w) ? quoted.has(w) : said.has(w))) && (NEGATED.test(claim) || !NEGATED.test(quote));
  return { text: exact ? claim : quote.trim().replace(/[.!?]+$/, ''), exact, related: facts.some((w) => quoted.has(w)) };
}

export interface Analysis {
  confirmed: { text: string; evidence: string; category: string }[];
  unclear: { text: string; evidence: string; explanation: string; question: string }[];
  missing: { text: string; explanation: string; question: string }[];
  extraQuestions: string[];
  brief: Record<'pages' | 'deliverables' | 'responsibilities' | 'constraints' | 'deadlines', string[]>;
}

const LOOK = /^(modern|clean|nice|attractive|beautiful|premium|professional|sleek|trendy|eye[- ]catching|stylish|elegant|minimal(ist)?|classy|fancy|pretty|cool|unique)$/i;
const list = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] ?? '');
/** One question for all words about the look, and one for all words about time, so the client is not asked the same thing twice. */
export function vagueItems(found: string[]): Analysis['unclear'] {
  const all = uniqueBy(found, (w) => w.toLowerCase()), look = all.filter((w) => LOOK.test(w)), when = all.filter((w) => WHEN.test(w));
  return all.map((w) => ({
    text: `Meaning of “${w}”`, evidence: w, explanation: `“${w}” means something different to each person, so it cannot be built or checked yet.`,
    question: when.includes(w) ? `What date do you have in mind for “${when[0]}”?`
      : look.includes(w) ? `What ${look.length > 1 ? 'do' : 'does'} ${list(look.map((x) => `“${x.toLowerCase()}”`))} mean for you? Is there an example you like?`
        : /^(cheap|affordable|flexible|reasonable|good price)$/i.test(w) ? `What amount do you have in mind for “${w.toLowerCase()}”?`
          : /^(etc|and so on)$/i.test(w) ? `What else belongs to “${w}”?` : `What does “${w.toLowerCase()}” mean for you? How would you check it?`,
  }));
}
export const scopeItem = (what: string, evidence: string, said = evidence) => ({
  text: `${what}: in or out of scope`, evidence, explanation: 'Mentioned as a possibility, not as a decision.', question: `You mentioned “${said}”. Should this be part of the project now?`,
});

const topicOf = (s: string) => (/\b(deadline|launch date|timeline|time ?frame|delivery date|completion date|due date)\b/i.test(s) ? 'time' : /\bbudget\b/i.test(s) ? 'money' : null);
const overlaps = (a: [number, number], b: [number, number]) => a[0] < b[1] && b[0] < a[1];

/** How the quoted words are meant. Plain wins when the same words are used more than once. */
function meaning(statements: Statement[], ranges: [number, number][]): { mood: Mood | 'ignored'; clause: Clause | null } {
  const hit = statements.flatMap((s) => s.clauses.filter((c) => ranges.some((r) => overlaps(r, [c.start, c.end]))).map((clause) => ({ mood: s.ignored ? 'ignored' as const : clause.mood, clause })));
  return hit.find((h) => h.mood === 'plain') ?? hit.find((h) => h.mood !== 'ignored') ?? { mood: 'ignored', clause: null };
}

/**
 * The last word on every analysis, from an AI or from the basic rules.
 * Confirmed means: quoted, the quote says it, the client means it, and nothing else in the request contradicts it.
 */
export function validateAnalysis(raw: RawAnalysis, source: string): Analysis {
  const statements = statementsOf(source), conflicts = conflictsIn(statements);
  const missing = raw.missing.map((m) => ({ text: m.item, explanation: m.whyItMatters, question: m.question }));
  const demote = (text: string, question?: string) => {
    missing.push({
      text,
      explanation: 'This could not be matched to the original text; verify with the client.',
      question: question ?? `Can you confirm whether this is required: ${text.replace(/[.?!]$/, '')}?`,
    });
  };

  const unclear = raw.unclear.flatMap((u) => {
    const at = findQuotes(source, u.evidence);
    if (!at.length) demote(u.requirement, u.question);
    return at.length && meaning(statements, at).mood !== 'ignored' ? [{ text: u.requirement, evidence: u.evidence, explanation: u.explanation, question: u.question }] : [];
  });
  const quoted = (s: string) => unclear.some((u) => key(u.evidence).includes(key(s)) || key(s).includes(key(u.evidence)));

  /** Takes a contested value out of a claim: "5 page website" becomes "website" while the number of pages is open. */
  const settle = (text: string, evidence: string) => {
    const at = findQuotes(source, evidence), free = at.filter((r) => !conflicts.some((c) => c.ranges.some((x) => overlaps(r, x))));
    if (free.length) return { text, evidence };
    const rest = evidence.replace(PAGE_COUNT, ' ').replace(/\s+/g, ' ').trim().replace(/^(an?|the)\s+|[.!?]+$/gi, '');
    return rest !== evidence && /\b(web ?site|site|app|shop|brochure|booklet)\b/i.test(rest) && hasEvidence(rest, source) ? { text: rest.charAt(0).toUpperCase() + rest.slice(1), evidence: rest } : null;
  };

  const confirmed: Analysis['confirmed'] = [], loose: string[] = [];
  for (const c of raw.confirmed) {
    const claim = backed(c.requirement, c.evidence, source);
    if (!claim) { demote(c.requirement); continue; }
    const { mood, clause } = meaning(statements, findQuotes(source, c.evidence));
    if (mood === 'ignored' || mood === 'question') continue;
    if (mood === 'tentative') {
      if (!quoted(c.evidence)) unclear.push(scopeItem(claim.text, clause!.text));
      continue;
    }
    let { text } = claim;
    let category = c.category || 'General';
    if (mood === 'negated') {
      // "Payments" quoted from "We don't need payments" is a limit, in the client's words.
      if (!NEGATED.test(text)) text = clause!.text.replace(/[.!?]+$/, '');
      category = 'Limits';
    }
    const vague = text.match(VAGUE) ?? [];
    loose.push(...vague.filter((w) => hasEvidence(w, source) && !quoted(w)));
    if (vague.length) text = text.replace(VAGUE, ' ').replace(/\s+/g, ' ').replace(/ ([,.])/g, '$1').replace(/^\W+|[\s,]+$/g, '');
    if (!words(text).some((w) => !FILLER.has(w) || /^(website|site|page|pages|system)$/.test(w))) continue;
    const ok = settle(text, c.evidence);
    if (ok) confirmed.push({ ...ok, category });
  }
  unclear.push(...vagueItems(loose), ...conflicts.map((c) => ({ text: c.topic, evidence: c.evidence, explanation: c.explanation, question: c.question })));

  // The same decision is asked for once: "ASAP" and a missing deadline need one answer.
  const asked = new Map<string, string>();
  const topic = (x: { text: string; evidence?: string; question: string }) => {
    const e = x.evidence ?? '';
    return WHEN.test(e) ? 'time' : /^What amount do you have in mind/.test(x.question) ? 'money' : topicOf(x.text);
  };
  const share = <T extends { text: string; evidence?: string; question: string }>(l: T[]) => l.map((x) => {
    const t = topic(x);
    if (t && !asked.has(t)) asked.set(t, x.question);
    return t ? { ...x, question: asked.get(t)! } : x;
  });
  const one = { unclear: share(uniqueBy(unclear, (c) => key(c.text))), missing: share(uniqueBy(missing, (c) => key(c.text))) };

  const rank = { high: 0, medium: 1, low: 2 };
  const cited = (l: { text: string; evidence: string }[], limits = false) => uniqueBy(l.flatMap((x) => {
    const claim = backed(x.text, x.evidence, source), { mood } = meaning(statements, findQuotes(source, x.evidence));
    if (!claim || !(claim.exact || claim.related) || !(mood === 'plain' || (limits && mood === 'negated')) || (isVague(claim.text) && !content(claim.text.replace(VAGUE, ' ')).length)) return [];
    const ok = settle(claim.text.replace(VAGUE, ' ').replace(/\s+/g, ' ').trim(), x.evidence);
    return ok ? [ok.text] : [];
  }), key);
  return {
    confirmed: uniqueBy(confirmed, (c) => key(c.text)),
    ...one,
    extraQuestions: [...raw.questions].sort((a, b) => rank[a.priority] - rank[b.priority]).map((q) => q.question).filter((q) => { const t = topicOf(q); return !t || !asked.has(t); }),
    brief: {
      pages: cited(raw.brief.pages),
      deliverables: cited(raw.brief.deliverables),
      responsibilities: cited(raw.brief.responsibilities, true),
      constraints: cited(raw.brief.constraints, true),
      deadlines: cited(raw.brief.deadlines),
    },
  };
}
