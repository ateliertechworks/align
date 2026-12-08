import { describe, expect, it } from 'vitest';
import { validateAnalysis } from '@/lib/ai/evidence';
import { ruleAnalysis } from '@/lib/ai/rules';
import { findQuote, segments } from '@/lib/analysis/highlight';
import { partsIn } from '@/lib/analysis/site-parts';
import { renderPrototype } from '@/lib/prototype/render';
import { buildPrototype } from '@/lib/prototype/spec';
import { emptyBrief } from '@/services/projects';

const ids = (s: string) => partsIn(s).map((p) => p.id);

describe('the example from the plan', () => {
  it('separates the contact form, the vague words and the gaps', () => {
    const text = 'Build a modern website quickly. It needs a contact form.', a = validateAnalysis(ruleAnalysis(text), text);
    expect(a.confirmed.map((c) => c.evidence)).toEqual(['website', 'contact form']);
    expect(a.unclear.map((u) => u.evidence)).toEqual(['modern', 'quickly']);
    expect(a.missing.map((m) => m.text)).toEqual(expect.arrayContaining(['Number of pages', 'Content and branding assets', 'Definition of done']));
  });
  it('keeps definite parts of a vague sentence', () => {
    const text = 'I want a simple site with a contact form and a gallery.';
    expect(validateAnalysis(ruleAnalysis(text), text).confirmed.map((c) => c.text)).toEqual(expect.arrayContaining(['Contact form', 'Gallery']));
  });
});

it('treats "no blog" as a limit, not a deliverable', () => {
  const a = ruleAnalysis('I need a gallery page. No blog.');
  expect(a.brief.constraints.map((c) => c.text)).toEqual(['No blog']);
  expect(a.brief.pages.map((c) => c.text)).toEqual(['Gallery page']);
});

describe('a stated fact is never lost', () => {
  const read = (text: string) => { const a = validateAnalysis(ruleAnalysis(text), text); return { ok: a.confirmed.map((c) => c.text), missing: a.missing.map((m) => m.text), limits: a.brief.constraints, dates: a.brief.deadlines }; };
  it('keeps a plain amount and an offer to send the logo', () => {
    const r = read('We need a shop page. Budget is $2,400. I will send the logo and photos.');
    expect(r.ok).toEqual(expect.arrayContaining(['Budget is $2,400', 'I will send the logo and photos']));
    expect(r.limits).toEqual(['Budget is $2,400']);
  });
  it('keeps an amount and a date next to a vague word', () => {
    const r = read('Keep it simple, my budget is $500 and launch by 3 May.');
    expect(r.ok).toEqual(['My budget is $500', 'Launch by 3 May']);
    expect(r.missing).not.toContain('Budget');
    expect(r.missing).not.toContain('Deadline');
  });
  it('does not take a word, a question or a doubt for an answer', () => {
    const r = read('We need a home page at a good price. It should launch soon. Can you do the hosting? I am not sure about the logo.');
    expect(r.missing).toEqual(expect.arrayContaining(['Budget', 'Deadline', 'Domain and hosting', 'Content and branding assets']));
  });
});

describe('highlighting', () => {
  it('finds quotes by whole word and across different spacing', () => {
    expect(findQuote('From Venice, a nice site', 'nice')).toEqual([15, 19]);
    const s = 'It’s\n a  home page';
    expect(s.slice(...findQuote(s, "it's a home page")!)).toBe(s);
    expect(findQuote('abc', 'xyz')).toBeNull();
  });
  it('never loses text, and a vague word wins over its sentence', () => {
    const s = 'A fast home page. Bye.';
    const parts = segments(s, [{ id: 'c', kind: 'CONFIRMED', evidence: 'A fast home page.' }, { id: 'u', kind: 'UNCLEAR', evidence: 'fast' }]);
    expect(parts.map((p) => p.text).join('')).toBe(s);
    expect(parts.map((p) => p.id)).toEqual(['c', 'u', 'c', null]);
  });
});

describe('prototype', () => {
  it('contains only pages the brief names', () => {
    expect(ids('home, menu and contact pages, but no blog')).toEqual(['home', 'menu', 'contact']);
    expect(ids("We don't need a gallery. Tell us about prices")).toEqual([]);
    expect(ids('Home page, maybe a blog')).toEqual(['home']);
    expect(ids('No blog, gallery or login')).toEqual([]);
    expect([ids('Blog: in or out of scope → Yes please'), ids('Blog: in or out of scope → Later, after launch')]).toEqual([['blog'], []]);
    const p = buildPrototype('Cake shop', '', { ...emptyBrief(), confirmed: 'A menu page\nContact form', unresolved: 'Budget (missing)' });
    expect(p.pages.map((x) => x.id)).toEqual(['home', 'menu', 'contact']);
    expect(p.features).toEqual(['form']);
    expect(p.open).toEqual(['Budget']);
  });
  it('escapes everything that comes from people', () => {
    const made = buildPrototype('<script>x</script>', '"><img src=x onerror=y>', { ...emptyBrief(), unresolved: '<b>hi</b>' });
    const proto = { ...made, token: 't', style: 'bold' as const, briefVersion: 0, revision: 1 };
    expect(renderPrototype(proto, 'home')).not.toMatch(/<script>x|<img|<b>hi/);
    expect(renderPrototype(proto, 'shop')).toBeNull();
  });
});
