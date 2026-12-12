import { describe, expect, it } from 'vitest';
import { candidates, classifyRequest, hasAgreedLines, sameBrief, terms } from '@/lib/scope/match';
import type { Brief } from '@/types';

const brief = (b: Partial<Brief>): Brief => ({ overview: '', confirmed: '', pages: '', deliverables: '', responsibilities: '', constraints: '', deadlines: '', unresolved: '', ...b });
const BAKERY = brief({
  overview: '5 requirement(s) confirmed, 0 need clarification and 0 detail(s) are still missing.',
  confirmed: 'Website for our bakery\nHome page\nMenu page\nContact page\nCustomers must be able to order cakes online with a payment system\nNo blog\nBudget: $1,800',
  pages: 'Home page\nMenu page\nContact page',
  responsibilities: 'Content and branding assets: Our photographer sends all photos by 15 January',
  constraints: 'No blog\nBudget: $1,800',
  unresolved: 'Newsletter (unclear)',
});
const check = (text: string, page: string | null = null) => classifyRequest(text, page, BAKERY);

describe('scope guard matching', () => {
  it('finds the exact signed line that covers a change to agreed work', () => {
    expect(check('The menu text is hard to read.')).toEqual({ verdict: 'IN_BRIEF', line: 'Menu page', section: 'confirmed', excluded: false });
    expect(check('Please make the order button larger on mobile.')).toMatchObject({ verdict: 'IN_BRIEF', line: 'Customers must be able to order cakes online with a payment system' });
    expect(check('Could the checkout show the total?').line).toBe('Customers must be able to order cakes online with a payment system');
  });
  it('uses the page a change was marked on', () => {
    expect(check('Make this heading darker.').verdict).toBe('NEW');
    expect(check('Make this heading darker.', '/contact')).toMatchObject({ verdict: 'IN_BRIEF', line: 'Contact page' });
    expect(check('Make this heading darker.', '/demo-site/menu.html')).toMatchObject({ verdict: 'IN_BRIEF', line: 'Menu page' });
  });
  it('flags something more as a new request, even when it is placed on an agreed page', () => {
    expect(check('We also need a login area for members.')).toEqual({ verdict: 'NEW', line: null, section: null, excluded: false });
    expect(check('Add prices next to each cake on the menu page.').verdict).toBe('NEW');
    expect(check('Add a gallery', '/menu').verdict).toBe('NEW');
    expect(check('Please add a contact page link in the footer.')).toMatchObject({ verdict: 'IN_BRIEF', line: 'Contact page' });
  });
  it('shows the line that rules a request out', () => {
    expect(check('Could you also add a blog for our recipes?')).toEqual({ verdict: 'NEW', line: 'No blog', section: 'confirmed', excluded: true });
  });
  it('never takes evidence from unresolved items, the overview, budgets, dates or duties', () => {
    expect(check('Add a newsletter sign-up.').verdict).toBe('NEW');
    expect(check('Use a bigger photo at the top.').verdict).toBe('NEW');
    expect(check('Show the budget on the home page').line).toBe('Home page');
    expect(candidates(BAKERY).filter((c) => c.feature).map((c) => c.line)).not.toContain('Budget: $1,800');
  });
  it('matches plurals and common synonyms, ignores filler words', () => {
    expect(terms('Please make the Photos and pictures bigger on the page')).toEqual(['photo']);
    expect(terms('Bookings and reservations')).toEqual(['book']);
  });
  it('knows when a brief can be signed and when two briefs are the same', () => {
    expect(hasAgreedLines(brief({ overview: 'x', unresolved: 'y' }))).toBe(false);
    expect(hasAgreedLines(BAKERY)).toBe(true);
    expect(sameBrief(BAKERY, { ...BAKERY, pages: '  Home page\n\nMenu page\nContact page ' })).toBe(true);
    expect(sameBrief(BAKERY, { ...BAKERY, pages: 'Home page' })).toBe(false);
  });
});
