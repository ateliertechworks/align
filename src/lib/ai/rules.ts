import { partsIn, partsNamed } from '../analysis/site-parts';
import { inLanguage } from '../analysis/talk';
import { languageOf, read, wantedIn } from '../analysis/tamil';
import { FEELING, isVague, MONEY, REJECTED, statementsOf, TIME, VAGUE, type Clause } from '../analysis/wording';
import { scopeItem, vagueItems } from './evidence';
import type { RawAnalysis } from './schema';

/** "We need ...", "It should have ...", "Our hiking club needs ...", "Build ...": what follows is what the client wants. */
const LEAD = /^(?:(?:hi|hello|hey|and|also|then|please|so)\b\W*)*(?:[\p{L}\p{N}'’-]+\s+){0,5}?(?:needs?|wants?|(?:would|['’]d) like|(?:should|must|has to) (?:have|include|contain)|includes?|looking for|deliver|build|create|design|develop|add|just|with)\s+(?:to have\s+)?/iu;
const ORDER = /^\W*(please\s+)?(keep|use|change|show|put|move|replace)\b/i;
const REQUEST = /\b(needs?|wants?|should|must|has to|have to|include|add|looking for|would like|require|able to|make it|translate|redesign|fix|update)\b/i;
/** A sentence about what the people using the product do. */
const ROLE = /^\W*(customers?|users?|members?|visitors?|drivers?|staff|admins?|people|guests?|patients?|students?|parents?|teachers?|employees|buyers|sellers|readers|players)\b/i;
const DUTY = /\b(?:send|provide|supply|write|handle|host|take|give|get|share|pay|arrange|prepare|upload|bring|manage|maintain|print|own)\b/i;
const WHO = /^\W*(?:(?:I|[Ww]e|[Yy]ou|IT|[Cc]lient|[Mm]y \w+|[Oo]ur \w+|[Tt]he (?!site|website|app|page|shop)\w+|(?!It\b|This|That|There|The\b)[A-Z][a-z]+)(?:['’]ll|\s+(?:will|can|shall))|[Yy]ou|I|[Ww]e)\s+(?:also\s+)?(?=(?:send|provide|supply|write|handle|host|take|give|get|share|pay|arrange|prepare|upload|bring|manage|maintain|print|own)\b)/;
const READY = /\b(logo|brand(ing)?|content|texts?|copy|photos?|images?|pictures?)\b.*\b(ready|attached|done)\b/i;
/** Words that show a piece of a list is more than a name. */
const VERB = /\b(is|are|was|be|am|can|could|should|must|will|would|to|that|which|who|where|when|do|does|has|have|able|it|we|i|you|they|something|anything|help|someone)\b/i;
const PERSON = /^((web|app|graphic|good|new) )*(developer|designer|freelancer|agency|quote)\b/i;

/** Things people ask for without a verb: "training for 3 staff members", "website for my garage". Keeps "Best, Marta" out of the list. */
const THING = /\b(logo|training|manual|guide|source code|files?|forms?|documents?|documentation|report|video|banner|design|pages?|support|seo)\b/i;
const DONE = /definition of done|(done|finished|complete) (when|once|if)|acceptance/i;

const WEB = /\b(web ?sites?|sites?|web ?app|web|landing page|home ?page|pages?|online (shop|store)|e-?commerce|blog|portfolio|dashboard)\b/i;
const APP = /\b(app|android|ios|iphone|ipad|software)\b/i;
const PRINT = /\b(brochure|booklet|flyers?|poster|business cards?|leaflet|report|print|translate|translation)\b/i;

const CONTENT = /\b(logo|brand(ing)?|content|texts?|copy|photos?|images?|pictures?)\b/i;
interface Check { said: (s: string) => boolean; item: string; why: string; ask: string; for: 'all' | 'web' | 'software' }
const CHECKS: Check[] = [
  { said: (s) => MONEY.test(s), item: 'Budget', why: 'Sets scope and what can be delivered.', ask: 'What budget range should I plan for?', for: 'all' },
  { said: (s) => TIME.test(s) && !CONTENT.test(s) && !DUTY.test(s), item: 'Deadline', why: 'Affects planning and priorities.', ask: 'Is there a fixed launch date or deadline?', for: 'all' },
  { said: (s) => /\bpages?\b/i.test(s), item: 'Number of pages', why: 'Decides how much there is to design and build.', ask: 'How many pages do you need, and which ones?', for: 'web' },
  { said: (s) => DONE.test(s), item: 'Definition of done', why: 'Without it, nobody can say when the work is finished.', ask: 'What must be working for you to call this project finished?', for: 'all' },
  { said: (s) => /domain|hosting|\bhost/i.test(s), item: 'Domain and hosting', why: 'Someone must own and pay for them.', ask: 'Who will provide the domain and hosting?', for: 'web' },
  { said: (s) => CONTENT.test(s) && (WHO.test(s) || READY.test(s)), item: 'Content and branding assets', why: 'Delays are common when assets arrive late.', ask: 'Who will supply the logo, text and images, and by when?', for: 'all' },
  { said: (s) => /react|wordpress|shopify|wix|\bphp\b|next\.?js|\bstack\b|platform|android|\bios\b|iphone/i.test(s), item: 'Preferred technology', why: 'Impacts cost and future maintenance.', ask: 'Do you have a technology or platform preference?', for: 'software' },
];

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const ENDS = new RegExp(`^(?:(?:an?|the|some|our|very|really|also|just|and|with|${VAGUE.source.slice(3, -3)})(?:\\s+|,\\s*|$))+|(?:\\s+(?:please|${VAGUE.source.slice(3, -3)}))+$`, 'gi');
/** "a modern website for our bakery" names a "website for our bakery". The result is always a piece of the original. */
const nameOf = (piece: string) => piece.trim().replace(/[.!?]+$/, '').replace(ENDS, '').replace(/(\s+(at|in|for|with|an?|the|and|of))+$/i, '').trim();

/** The rule-based analyser. No AI involved: used live in the browser, and on the server when no AI answers (labelled as such). */
export function ruleAnalysis(text: string): RawAnalysis {
  type Item = RawAnalysis['confirmed'][number] & { section: 'pages' | 'deliverables' | 'responsibilities' | 'constraints' | 'deadlines' };
  const items: Item[] = [], vague: string[] = [], scope: ReturnType<typeof scopeItem>[] = [], said: string[] = [];
  const statements = statementsOf(text).filter((s) => !s.ignored);
  const lang = languageOf(text), talk = inLanguage(lang);
  const push = (evidence: string, section: Item['section'], category: string, requirement = evidence.replace(/[.!?]+$/, '')) => { if (requirement.length > 1) items.push({ requirement: capital(requirement), evidence, category, section }); };
  const feature = (e: string, name?: string) => {
    if (DONE.test(e)) return push(e, 'constraints', 'Limits');
    if (!name && /^\W*((it|the (web)?site|the app)\s+)?(must|should|has to)\b/i.test(e) && !partsNamed(e).length) return push(e, 'constraints', 'General');
    const parts = partsNamed(e), role = !name && ROLE.test(e), page = parts.some((p) => p.kind === 'page');
    push(e, parts.length || role || /\b(page|form)s?$/i.test(name ?? e) ? 'pages' : 'deliverables', parts.some((p) => p.id === 'pay') ? 'Payments' : page || /\bpages?$/i.test(name ?? e) ? 'Pages' : parts.length || role ? 'Features' : 'General', name);
  };
  /** A list of names. Returns false when some piece is more than a name. */
  const names = (object: string) => {
    const pieces = object.replace(/[.!?]+$/, '').split(/\s+(?:and|with|&|\+)\s+(?:also\s+|with\s+)?/i).map(nameOf).filter(Boolean);
    if (pieces.some((p) => VERB.test(p) || /\bones?$/i.test(p) || isVague(p) || p.split(/\s+/).length > 8)) return false;
    for (const p of pieces) if (!PERSON.test(p)) feature(p, p);
    return true;
  };
  const thing = (s: string) => partsNamed(s).length > 0 || [THING, WEB, APP, PRINT].some((re) => re.test(s));

  /** Tamil and Tanglish: the quote is the client's own text, the requirement is its English meaning. */
  const foreign = (c: Clause) => {
    const r = read(c.text), known = r.phrases.filter((p) => p.type === 'thing' || p.type === 'role');
    vague.push(...r.vague.map((w) => w.src));
    if (c.mood === 'tentative') {
      const name = partsNamed(r.en).map((p) => p.label).join(' and ') || capital(known.map((p) => p.words.map((w) => w.en).join(' ')).join(' and '));
      if (name) scope.push(scopeItem(name, c.text, c.text.replace(/[.!?]+$/, ''), lang));
      return;
    }
    if (c.mood === 'question') return;
    // Only words the list does not know: better to ask than to guess.
    if (r.phrases.length && !r.verb && r.phrases.every((p) => p.words.every((w) => w.unknown))) {
      const words = c.text.replace(/[.!?]+$/, '');
      scope.push({ text: `Client’s words, not translated: “${words}”`, evidence: words, explanation: 'These words are not in the word list, so they need a person to read them.', question: talk.vague(words), english: inLanguage('en').vague(words) });
      return;
    }
    const found = wantedIn(c.text);
    said.push(c.en ?? c.text, ...found.map((w) => w.text));
    if (r.verb === 'pay' && c.mood === 'plain') said.push('payment');
    for (const w of found) {
      const evidence = c.text.slice(w.start, w.end).replace(/[.!?]+$/, '');
      if (c.mood === 'negated' || w.type === 'limit') push(evidence, 'constraints', 'Limits', w.type === 'limit' ? w.text : `No ${w.text.charAt(0).toLowerCase()}${w.text.slice(1)}`);
      else if (w.type === 'time') push(evidence, 'deadlines', 'Limits', w.text);
      else if (w.type === 'money') push(evidence, 'constraints', 'Limits', w.text);
      else if (w.type === 'duty') push(evidence, 'responsibilities', 'Responsibilities', w.text);
      else {
        const parts = partsNamed(w.text), page = parts.some((p) => p.kind === 'page') || /\b(page|form)s?$/i.test(w.text);
        push(evidence, parts.length || page || ROLE.test(w.text) ? 'pages' : 'deliverables', parts.some((p) => p.id === 'pay') ? 'Payments' : ROLE.test(w.text) ? 'Features' : page ? 'Pages' : parts.length ? 'Features' : 'General', w.text);
      }
    }
  };

  for (const s of statements) {
    if (s.clauses.some((c) => c.en !== undefined)) { s.clauses.forEach(foreign); continue; }
    if (s.text.replace(/\W/g, '').length < 3) continue;
    for (const c of s.clauses) {
      const words = c.text.match(VAGUE) ?? [], feeling = c.text.match(FEELING)?.[1];
      vague.push(...words, ...(feeling && !words.some((w) => w.includes(feeling)) ? [feeling] : []));
    }
    said.push(...s.clauses.filter((c) => c.mood === 'plain' || (c.mood === 'negated' && !/\?\W*$/.test(s.text))).map((c) => c.text));

    const run = s.clauses.filter((c) => c.mood === 'tentative' && (partsNamed(c.text).length > 0 || !/not sure|unsure|know|idea|decided/i.test(c.text)));
    for (const c of run) {
      const name = partsNamed(c.text).map((p) => p.label).join(' and ') || capital(nameOf(c.text.replace(/^.*?\b(maybe|perhaps|possibly|probably|might (want|need|add)|thinking (of|about)|considering)\b/i, '').replace(/\b((could|can|may) (come|wait)|later|too|eventually|in (the )?future|if possible)\b/gi, ' ').replace(/\s+/g, ' ')));
      scope.push(scopeItem(name || c.text, c.text, text.slice(run[0]!.start, run.at(-1)!.end).replace(/[.!?]+$/, ''), lang));
    }

    const isFact = (c: Clause) => MONEY.test(c.text) || TIME.test(c.text) || WHO.test(c.text) || READY.test(c.text);
    const first = s.clauses[0]!;
    // "Drivers log in, see their route and mark parcels": one requirement, not three.
    if (s.clauses.every((c) => c.mood === 'plain' && !isFact(c)) && !isVague(s.text) && (ROLE.test(s.text) || ORDER.test(s.text) || (REQUEST.test(first.text) && !LEAD.test(first.text)))) { feature(s.text); continue; }
    let inList = false;
    const bare = !s.clauses.some((c) => VERB.test(c.text) || REQUEST.test(c.text) || ORDER.test(c.text));
    for (const c of s.clauses) {
      if (c.mood === 'negated') { if (REJECTED.test(c.text) || REQUEST.test(c.text) || isFact(c)) { if (!isVague(c.text)) push(c.text, 'constraints', 'Limits'); } continue; }
      if (c.mood !== 'plain') continue;
      if (WHO.test(c.text) || READY.test(c.text)) { push(c.text, MONEY.test(c.text) ? 'constraints' : 'responsibilities', MONEY.test(c.text) ? 'Limits' : 'Responsibilities'); continue; }
      let t = c.text;
      const lead = t.match(LEAD)?.[0];
      if (TIME.test(t)) {
        // "We need a website by 15 March" states a thing and a date.
        const cut = lead ? t.slice(lead.length).search(/\s(by|before|until|within|in)\s/i) : -1, when = cut > 2 ? t.slice(lead!.length + cut + 1) : t;
        push(TIME.test(when) ? when : t, 'deadlines', 'Limits');
        if (when === t || !TIME.test(when)) continue;
        t = t.slice(0, lead!.length + cut);
      } else if (MONEY.test(t)) { push(t, 'constraints', 'Limits'); continue; }
      if (lead && names(t.slice(lead.length))) inList = true;
      else if ((inList || (bare && thing(t))) && !lead && !REQUEST.test(t) && names(t)) inList = true;
      else if (inList && !lead && !isVague(t)) feature(t);
      else if (!isVague(t) && (REQUEST.test(t) || ROLE.test(t) || CHECKS.some((k) => k.item !== 'Number of pages' && k.said(t)))) feature(t);
      // A vague sentence can still name something definite.
      else for (const p of partsIn(t)) { const e = t.match(p.re)?.[0]; if (e) feature(e); }
    }
  }

  // "home, menu and contact pages" names three pages.
  for (const i of items) if (i.section === 'pages' && /^(home|about|services|menu|contact|pricing|events)$/i.test(i.requirement)) i.requirement += ' page';
  for (const i of items) i.requirement = i.requirement.replace(/^(home|about|services|menu|contact|gallery|events|pricing) pages$/i, '$1 page');

  const web = WEB.test(said.join('\n')) && !PRINT.test(said.join('\n')), software = web || APP.test(said.join('\n'));
  const missing = CHECKS.filter((k) => (k.for === 'all' || (k.for === 'web' ? web : software)) && !said.some(k.said)).map((k) => ({ item: k.item, whyItMatters: k.why, question: k.ask }));
  if (!software && !items.some((i) => i.section === 'pages' || i.section === 'deliverables')) missing.unshift({ item: 'What to deliver', whyItMatters: 'The request does not name anything to build.', question: 'What exactly should I deliver?' });
  if (said.some((s) => partsIn(s).some((p) => p.id === 'pay')) && !/stripe|razorpay|paypal|\bupi\b|gateway/i.test(said.join('\n'))) {
    missing.push({
      item: 'Payment provider', whyItMatters: '“Payment” is stated but no provider or method is.',
      question: 'Which payment provider and methods should be supported?',
    });
  }
  const local = missing.map((m) => (lang === 'en' ? m : { ...m, question: talk.items[m.item] ?? m.question, questionEnglish: m.question }));
  const section = (name: Item['section']) => items.filter((i) => i.section === name).map((i) => ({ text: i.requirement, evidence: i.evidence })).slice(0, 60);
  return {
    confirmed: items.slice(0, 80).map(({ requirement, evidence, category }) => ({ requirement, evidence, category })),
    unclear: [...vagueItems(vague, lang), ...scope].slice(0, 60).map(({ text: requirement, english, ...x }: ReturnType<typeof vagueItems>[number]) => ({ requirement, ...x, ...(english ? { questionEnglish: english } : {}) })), missing: local, questions: [],
    brief: { pages: section('pages'), deliverables: section('deliverables'), responsibilities: section('responsibilities'), constraints: section('constraints'), deadlines: section('deadlines') },
  };
}
