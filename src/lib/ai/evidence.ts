import { conflictsIn, PAGE_COUNT } from '../analysis/conflicts';
import { findQuotes } from '../analysis/highlight';
import { inLanguage } from '../analysis/talk';
import { amounts, languageOf, read, toEnglish, unknownIn, type Language } from '../analysis/tamil';
import { isVague, meaningOf, NEGATED, statementsOf, VAGUE, WHEN, type Clause, type Mood, type Statement } from '../analysis/wording';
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
  if (languageOf(source) !== 'en') return translated(claim, quote, source, at);
  const around = statementsOf(source).filter((s) => at.some(([a, b]) => a < s.end && b > s.start)).map((s) => s.text).join(' ');
  const said = new Set(content(around)), quoted = new Set(content(quote)), facts = content(claim);
  // Numbers must be in the quote itself.
  const exact = facts.every((w) => (/^\d/.test(w) ? quoted.has(w) : said.has(w))) && (NEGATED.test(claim) || !NEGATED.test(quote));
  return { text: exact ? claim : quote.trim().replace(/[.!?]+$/, ''), exact, related: facts.some((w) => quoted.has(w)) };
}

/** Different English words for one Tamil word: a translation may use any of them. */
const SAME_WORD = new Map(['view see look visible', 'include add put', 'buy purchase', 'before by within until', 'display show', 'send provide share supply give deliver', 'shop store', 'photo picture image', 'register registration', 'contact enquiry inquiry', 'clothes textile dress', 'finish complete ready', 'create make build develop', 'rupee inr rs', 'booking book reserve reservation', 'search find', 'phone mobile', 'change edit update', 'handle manage take care', 'association society', 'food meal', 'jewellery jewelry', 'fee payment pay', 'detail information info', 'launch live start'].flatMap((l) => {
  const all = l.split(' ').map(stem);
  return all.map((w) => [w, all[0]!] as const);
}));
const meant = (s: string) => content(s).map((w) => SAME_WORD.get(w) ?? w);

/**
 * The same check across languages. The claim is in English and the quote is not, so the quote is read through the word list.
 * Numbers and names must be in the quote. Another word may be missing only when the quote has a Tamil word the list does not know.
 */
function translated(claim: string, quote: string, source: string, at: [number, number][]) {
  const around = statementsOf(source).filter((s) => at.some(([a, b]) => a < s.end && b > s.start)).flatMap((s) => [s.text, ...s.clauses.map(meaningOf)]).join(' ');
  const own = `${quote} ${read(quote).en}`, said = new Set(meant(around)), quoted = new Set(meant(own)), facts = meant(claim).filter((w) => w !== 'developer' && w !== stem('developer'));
  // "20 ஆயிரம்", "20k" and "20,000" are the same number.
  for (const m of amounts(own).matchAll(/\d+/g)) quoted.add(m[0]);
  const names = new Set(meant([...claim.matchAll(/(?<=[\p{L}\p{N}),:]\s+)\p{Lu}[\p{L}]*/gu)].map((m) => m[0]).join(' ')));
  const gaps = facts.filter((w) => (/^\d/.test(w) ? !quoted.has(w) && !quoted.has(amounts(w)) : !said.has(w)));
  const exact = !gaps.some((w) => /^\d/.test(w) || names.has(w)) && gaps.length <= unknownIn(quote) * 2 && (NEGATED.test(claim) || !NEGATED.test(read(quote).en));
  return { text: exact ? claim : toEnglish(quote) || `“${quote.trim()}”`, exact, related: facts.some((w) => quoted.has(w)) };
}

export interface Analysis {
  confirmed: { text: string; evidence: string; category: string }[];
  unclear: { text: string; evidence: string; explanation: string; question: string }[];
  missing: { text: string; explanation: string; question: string }[];
  extraQuestions: string[];
  /** The questions in English, when the client writes in another language. */
  english: Record<string, string>;
  brief: Record<'pages' | 'deliverables' | 'responsibilities' | 'constraints' | 'deadlines', string[]>;
}

const LOOK = /^(modern|clean|nice|attractive|beautiful|premium|professional|sleek|trendy|eye[- ]catching|stylish|elegant|minimal(ist)?|classy|fancy|pretty|cool|unique)$/i;
const list = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] ?? '');
/** One question for all words about the look, and one for all words about time, so the client is not asked the same thing twice. */
export function vagueItems(found: string[], lang: Language = 'en'): (Analysis['unclear'][number] & { english?: string })[] {
  const all = uniqueBy(found, (w) => w.toLowerCase());
  if (lang !== 'en') {
    const mean = (w: string) => read(w).en || w, talk = inLanguage(lang), en = inLanguage('en');
    const looks = all.filter((w) => LOOK.test(mean(w))), times = all.filter((w) => WHEN.test(mean(w)));
    return all.map((w) => {
      const m = mean(w), say = (t: typeof talk) => (WHEN.test(m) ? t.when(times[0]!) : LOOK.test(m) ? t.look(looks) : /^(cheap|low|affordable|reasonable|flexible)$/i.test(m) ? t.amount(w) : t.vague(w));
      return {
        text: `Meaning of “${w}”${m.toLowerCase() === w.toLowerCase() ? '' : ` (${m})`}`, evidence: w,
        explanation: `“${m}” means something different to each person, so it cannot be built or checked yet.`, question: say(talk), english: say(en),
      };
    });
  }
  const look = all.filter((w) => LOOK.test(w)), when = all.filter((w) => WHEN.test(w));
  return all.map((w) => ({
    text: `Meaning of “${w}”`, evidence: w, explanation: `“${w}” means something different to each person, so it cannot be built or checked yet.`,
    question: when.includes(w) ? `What date do you have in mind for “${when[0]}”?`
      : look.includes(w) ? `What ${look.length > 1 ? 'do' : 'does'} ${list(look.map((x) => `“${x.toLowerCase()}”`))} mean for you? Is there an example you like?`
        : /^(cheap|affordable|flexible|reasonable|good price)$/i.test(w) ? `What amount do you have in mind for “${w.toLowerCase()}”?`
          : /^(etc|and so on)$/i.test(w) ? `What else belongs to “${w}”?` : `What does “${w.toLowerCase()}” mean for you? How would you check it?`,
  }));
}
export const scopeItem = (what: string, evidence: string, said = evidence, lang: Language = 'en') => ({
  text: `${what}: in or out of scope`, evidence, explanation: 'Mentioned as a possibility, not as a decision.', question: inLanguage(lang).scope(said), ...(lang === 'en' ? {} : { english: inLanguage('en').scope(said) }),
});

/** The usual missing information, by whatever name an AI gives it. */
const TOPICS: [RegExp, string][] = [
  [/budget|price|cost/i, 'Budget'], [/deadline|launch|timeline|\bdate\b/i, 'Deadline'], [/payment/i, 'Payment provider'], [/\bpages?\b/i, 'Number of pages'], [/definition of done|acceptance|finished|success/i, 'Definition of done'],
  [/hosting|domain/i, 'Domain and hosting'], [/content|assets|photos|logo|text and images/i, 'Content and branding assets'], [/technology|platform/i, 'Preferred technology'],
];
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
  const lang = languageOf(source), talk = inLanguage(lang), english: Record<string, string> = {};
  /** The question for the client. Its English version is remembered for the developer. */
  const ask = (question: string, en?: string | null) => { if (lang !== 'en' && en && en !== question) english[question] ??= en; return question; };
  const missing = raw.missing.map((m) => {
    // An AI that forgot the client's language: the app's own wording for the usual topics is used instead.
    const known = lang !== 'en' && languageOf(m.question) === 'en' ? TOPICS.find(([re]) => re.test(m.item))?.[1] : undefined;
    return { text: m.item, explanation: m.whyItMatters, question: known ? ask(talk.items[known]!, m.questionEnglish || m.question) : ask(m.question, m.questionEnglish) };
  });
  const demote = (text: string, question?: string) => {
    missing.push({
      text,
      explanation: 'This could not be matched to the original text; verify with the client.',
      question: question ?? ask(talk.confirm(text.replace(/[.?!]$/, '')), inLanguage('en').confirm(text.replace(/[.?!]$/, ''))),
    });
  };

  const unclear = raw.unclear.flatMap((u) => {
    const at = findQuotes(source, u.evidence);
    if (!at.length) demote(u.requirement, u.question);
    return at.length && meaning(statements, at).mood !== 'ignored' ? [{ text: u.requirement, evidence: u.evidence, explanation: u.explanation, question: ask(u.question, u.questionEnglish) }] : [];
  });
  const quoted = (s: string) => unclear.some((u) => key(u.evidence).includes(key(s)) || key(s).includes(key(u.evidence)));

  /** Takes a contested value out of a claim: "5 page website" becomes "website" while the number of pages is open. */
  const settle = (text: string, evidence: string) => {
    const at = findQuotes(source, evidence), free = at.filter((r) => !conflicts.some((c) => c.ranges.some((x) => overlaps(r, x))));
    if (free.length) return { text, evidence };
    if (lang !== 'en') { const left = text.replace(PAGE_COUNT, ' ').replace(/\s+/g, ' ').trim(); return left !== text && /\b(website|site|app|shop)\b/i.test(left) ? { text: left.charAt(0).toUpperCase() + left.slice(1), evidence } : null; }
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
      if (!quoted(c.evidence)) { const item = scopeItem(claim.text, clause!.text, clause!.text, lang); unclear.push({ ...item, question: ask(item.question, 'english' in item ? item.english : undefined) }); }
      continue;
    }
    let { text } = claim;
    let category = c.category || 'General';
    if (mood === 'negated') {
      // "Payments" quoted from "We don't need payments" is a limit, in the client's words.
      if (!NEGATED.test(text)) text = lang === 'en' ? clause!.text.replace(/[.!?]+$/, '') : `No ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
      category = 'Limits';
    }
    const vague = text.match(VAGUE) ?? [];
    loose.push(...vague.filter((w) => hasEvidence(w, source) && !quoted(w)));
    if (lang !== 'en') loose.push(...read(c.evidence).vague.map((w) => w.src).filter((w) => !quoted(w)));
    if (vague.length) text = text.replace(VAGUE, ' ').replace(/\s+/g, ' ').replace(/ ([,.])/g, '$1').replace(/^\W+|[\s,]+$/g, '');
    if (!words(text).some((w) => !FILLER.has(w) || /^(website|site|page|pages|system)$/.test(w))) continue;
    const ok = settle(text, c.evidence);
    if (ok) confirmed.push({ ...ok, category });
  }
  unclear.push(...vagueItems(loose, lang).map(({ english: en, ...x }) => ({ ...x, question: ask(x.question, en) })), ...conflicts.map((c) => ({ text: c.topic, evidence: c.evidence, explanation: c.explanation, question: ask(c.question, c.english) })));

  // The same decision is asked for once: "ASAP" and a missing deadline need one answer.
  const asked = new Map<string, string>();
  const topic = (x: { text: string; evidence?: string; question: string }) => {
    const e = lang === 'en' ? x.evidence ?? '' : read(x.evidence ?? '').en;
    return WHEN.test(e) ? 'time' : /^What amount do you have in mind/.test(english[x.question] ?? x.question) ? 'money' : topicOf(x.text);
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
    ...one, english,
    extraQuestions: [...raw.questions].sort((a, b) => rank[a.priority] - rank[b.priority]).map((q) => ask(q.question, q.questionEnglish)).filter((q) => { const t = topicOf(english[q] ?? q); return !t || !asked.has(t); }),
    brief: {
      pages: cited(raw.brief.pages),
      deliverables: cited(raw.brief.deliverables),
      responsibilities: cited(raw.brief.responsibilities, true),
      constraints: cited(raw.brief.constraints, true),
      deadlines: cited(raw.brief.deadlines),
    },
  };
}
