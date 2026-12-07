/** Pages and features people name in a request. Shared by the basic rules and the prototype, so both read text the same way. */
export interface SitePart { id: string; label: string; re: RegExp; kind: 'page' | 'feature' }
const page = (id: string, label: string, re: RegExp): SitePart => ({ id, label, re, kind: 'page' });
const feature = (id: string, label: string, re: RegExp): SitePart => ({ id, label, re, kind: 'feature' });

export const SITE_PARTS: SitePart[] = [
  page('home', 'Home', /\b(home ?pages?|landing pages?)\b|\bhome\b(?=\s*(pages?|,|and\b|&|\.|$))/i),
  page('about', 'About', /\babout (us|pages?)\b|\babout\b(?=\s*(,|and\b|&|\.|$))/i),
  page('services', 'Services', /\bservices? pages?\b|\b(our|list of|show|the) services\b|^services$/i),
  page('menu', 'Menu', /(?<!navigation )(?<!dropdown )\bmenu\b/i),
  page('shop', 'Shop', /\bonline (shop|store)\b|\be-?commerce\b|\bproducts? (page|catalogue|catalog|list)\b|\bshop page\b|\bshopping cart\b|^shop$/i),
  page('gallery', 'Gallery', /\b(photo )?gallery\b|\bportfolio\b/i),
  page('booking', 'Booking', /\bbookings?\b|\bbook (a|an|online|appointments?|tables?|classes|sessions?)\b|\bappointments?\b|\breservations?\b/i),
  page('pricing', 'Pricing', /\bpricing\b|\bprice list\b|\bmembership plans?\b/i),
  page('events', 'Events', /\bevents? (page|calendar|list)\b|\bclass (schedule|timetable)\b|^events$/i),
  page('blog', 'Blog', /\bblog\b/i),
  page('faq', 'FAQ', /\bfaqs?\b/i),
  page('contact', 'Contact', /\bcontact (us|pages?|form|section|details)\b|\bcontact\b(?=\s*(,|and\b|&|\.|$))/i),
  feature('form', 'Contact form', /\b(contact|enquiry|inquiry) form\b/i),
  feature('order', 'Online ordering', /\border(s|ing)?\b[^.]{0,40}\bonline\b|\bonline order(s|ing)?\b/i),
  feature('pay', 'Payments', /\bpayments?( system)?\b|\bpay online\b|\bcheckout\b/i),
  feature('login', 'Customer accounts', /\blog ?in\b|\bsign ?(in|up)\b|\b(user|customer|member) accounts?\b/i),
  feature('search', 'Search', /\bsearch (bar|box|function|feature)\b|\bsearch for\b/i),
  feature('newsletter', 'Newsletter sign-up', /\bnewsletter\b/i),
  feature('map', 'Map and directions', /\b(google )?maps?\b|\bdirections\b/i),
  feature('reviews', 'Customer reviews', /\btestimonials?\b|\bcustomer reviews\b/i),
];

export const NEGATED = /\b(no|not|without|never|skip|exclude|except)\b|n['’]t\b/i;

/** "Home and menu, but no blog" names home and menu only. */
export function partsIn(text: string): SitePart[] {
  const clauses = text.split(/[,;.\n]|\bbut\b/i).map((c) => c.trim()).filter((c) => c && !NEGATED.test(c));
  // Commas also separate list items, so each clause is tested alone.
  return SITE_PARTS.filter((p) => clauses.some((c) => p.re.test(c)));
}
/** The phrase in the text that names a part, for use as evidence. */
export const namedParts = (sentence: string) => partsIn(sentence).flatMap((part) => {
  const evidence = sentence.match(part.re)?.[0];
  return evidence ? [{ part, evidence }] : [];
});
