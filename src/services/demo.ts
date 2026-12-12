import { validateAnalysis } from '@/lib/ai/evidence';
import { ruleAnalysis } from '@/lib/ai/rules';
import { buildDraft } from '@/lib/analysis/draft';
import { applyAnswers } from '@/lib/analysis/reply';
import { AppError } from '@/lib/errors';
import { createId } from '@/lib/id';
import { buildPrototype, prototypePath, type PrototypeStyle } from '@/lib/prototype/spec';
import { store } from '@/lib/store';
import { newToken } from '@/lib/tokens';
import type { FeedbackStatus, SessionUser } from '@/types';
import { setAnalysis } from './analyzer';
import { DEMO_AFTER, DEMO_PHOTOS } from './demo-photos';
import { newProject } from './projects';
import { deleteProject, imageKey, insertProject, photosOf, projectsOf, prototypeKey, readProject } from './repo';
import { checkScope, scopeNote, statusNote } from './scope';
import { DEMO_CLIENT, DEMO_DEVELOPER } from './users';

export const DEMO_PROJECT = 'demo-project';
/** Waits for the demo client's approval, so that the last step can be tried too. */
export const DEMO_APPROVAL = 'demo-loyalty';
/** Stored instead of a full address, so the demo works on whatever domain the app is deployed to. */
export const DEMO_SITE = '/demo-site/index.html';

const at = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000).toISOString();

interface Change { text: string; days: number; status?: FeedbackStatus; reply?: string; photo?: string; decline?: string; /** Days ago the updated photo was added. */ after?: number }
interface Sample {
  id: string; title: string; category: 'Website' | 'Web app' | 'E-commerce' | 'Landing page' | 'Other'; about: string;
  /** Name, email and phone. Left out: the demo client. */
  client?: [name: string, email: string, contact: string];
  /** Days since the last activity. */
  age: number; request: string;
  /** The message is pasted but not analysed yet. */
  raw?: boolean;
  /** Answers to the questions that contain the given word. */
  answers?: Record<string, string>;
  /** The answers are pasted as the client's reply, but not applied yet. */
  waiting?: boolean;
  /** How many checklist items are ticked. */
  done?: number;
  style?: PrototypeStyle; site?: boolean; joined?: boolean; changes?: Change[];
  end?: 'READY_FOR_APPROVAL' | 'COMPLETED'; archived?: boolean;
  /** The client signed the brief this many days ago, so changes are checked against it (Scope Guard). */
  signed?: number;
}

/** Invented businesses. Together they fill every step, status, category and list in the app. */
export const SAMPLES: Sample[] = [
  { id: DEMO_PROJECT, title: 'Bakery Website (Demo data)', category: 'Website', about: 'Sample project so you can explore the app. Demo data.', age: 0, site: true, joined: true, waiting: true,
    request: 'We need a modern website for our bakery. It should have a home page, a menu page and a contact page. Customers must be able to order cakes online with a payment system. The site should be fast and user-friendly. Please finish ASAP.',
    answers: { asap: '20 February', modern: 'Big photos, few words, like a magazine', fast: 'The menu opens within two seconds on a phone', 'user-friendly': 'My mother can order a cake without calling us', budget: '$1,800', deadline: '20 February', finished: 'A customer can order and pay for a cake', hosting: 'We own the domain. Please set up hosting.', logo: 'Our photographer sends everything by 15 January', technology: 'No preference', payment: 'Card and PayPal' },
    done: 1,
    changes: [
      { text: 'Please make the order button larger on mobile.', days: 0.01, photo: 'button' },
      { text: 'Add prices next to each cake on the menu page.', days: 0.05, status: 'IN_PROGRESS', reply: 'Working on it, will redeploy tomorrow.', photo: 'prices' },
      { text: 'Could the contact page mention parking?', days: 3, status: 'COMPLETED', reply: 'Agreed. It goes under the address.' },
    ] },
  { id: DEMO_APPROVAL, title: 'Bakery loyalty card', category: 'Landing page', about: 'Ten coffees, one free', age: 0.5, style: 'warm', joined: true, end: 'READY_FOR_APPROVAL',
    request: 'We want a landing page for our loyalty card. It should have a contact form and a newsletter sign-up. Budget is $400 and it must launch by 10 January.',
    answers: { page: 'One page is enough', hosting: 'Same as the bakery website', logo: 'Use the bakery logo. Text is ready.', finished: 'Guests can join from their phone', technology: 'No preference' },
    changes: [{ text: 'Our name should stand out more at the top.', days: 2, status: 'COMPLETED', reply: 'Agreed. The title is larger now.', photo: 'name', after: 1 }, { text: 'Please check the spelling of “loyalty”.', days: 3, status: 'COMPLETED', reply: 'Checked. It is spelled correctly everywhere.' }] },
  { id: 'demo-gym', title: 'Pulse Gym bookings', category: 'Web app', about: 'Classes and bookings for a local gym', client: ['Maya Rowe', 'maya@pulse-gym.example', '+1 555 0101'], age: 1,
    request: 'We need a simple website for our gym with a class timetable and a contact form. Members should be able to book classes online. Can you do it quickly?' },
  { id: 'demo-yoga', title: 'Riverside Yoga', category: 'Website', about: 'A new yoga studio by the river', client: ['Lena Okafor', 'lena@riverside-yoga.example', '+1 555 0102'], age: 2, raw: true,
    request: 'Hi! We are opening a yoga studio in spring and need a beautiful website. It should have a home page, a class timetable, a pricing page and a contact form. People should be able to book a class online. Our budget is $1,500. No blog please. Can it be ready soon?' },
  { id: 'demo-photo', title: 'Lens & Light portfolio', category: 'Website', about: 'Portraits and weddings in natural light', client: ['Noor Haddad', 'noor@lenslight.example', '+1 555 0103'], age: 3, style: 'calm', joined: true, signed: 3,
    request: 'I need a clean portfolio with a gallery page, an about page and a contact page. No blog. My budget is $800 and it must launch by 15 March.',
    answers: { clean: 'White space, large photos, no animations', hosting: 'I already own the domain. Please set up hosting.', logo: 'I will send everything by 20 January' },
    done: 3,
    changes: [{ text: 'Use a bigger photo at the top of the gallery.', days: 1, photo: 'gallery' }, { text: 'Could you also add a blog for wedding stories?', days: 1.5, decline: 'The signed brief says no blog. A blog would be a separate project, so I have not started it.' }, { text: 'Move the phone number above the form.', days: 2 }, { text: 'The menu text is hard to read.', days: 4, status: 'COMPLETED', reply: 'Agreed. Darker and one size larger in the final site.' }] },
  { id: 'demo-books', title: 'Corner Books reading night', category: 'Landing page', about: 'Monthly readings with local authors', client: ['Sam Whitlock', 'sam@cornerbooks.example', '+1 555 0104'], age: 4,
    request: 'We need a landing page for our monthly reading night. It should have an events page and a contact form. Budget is $600 and it must launch by 1 February.',
    answers: { hosting: 'We have both already', logo: 'Logo attached, photos by 5 January', finished: 'Guests can see the next date and save a seat', technology: 'WordPress, because we know it' } },
  { id: 'demo-hike', title: 'Trailhead hiking club', category: 'Other', about: 'Weekend walks for every level', client: ['Aiko Brandt', 'aiko@trailhead.example', '+1 555 0105'], age: 5, style: 'bold',
    request: 'Our hiking club needs a website with a home page, an events page and a gallery page. Members should be able to sign up for a newsletter. Budget is $700 and it must launch by 1 April.',
    answers: { hosting: 'The club pays for both', logo: 'Photos are ready, logo by 10 January', finished: 'Members find the next walk in one tap', technology: 'No preference' },
    done: 1 },
  { id: 'demo-plants', title: 'Fern & Moss plant shop', category: 'E-commerce', about: 'House plants, delivered with care', client: ['Theo Lindqvist', 'theo@fernmoss.example', '+1 555 0106'], age: 6, style: 'fresh', joined: true, end: 'READY_FOR_APPROVAL',
    request: 'We need an online shop for our plants. It should have a home page, a shop page and a contact page. Customers must be able to pay online. Budget is $2,400.',
    answers: { deadline: '1 April', hosting: 'Please take care of both', logo: 'Logo is ready, photos arrive on 10 February', payment: 'Card and PayPal', finished: 'A customer can buy a plant from a phone', technology: 'No preference' },
    changes: [{ text: 'Show the delivery days next to each plant.', days: 5, status: 'COMPLETED', reply: 'Agreed. It goes below each name in the final shop.', photo: 'shop' }, { text: 'Please add a photo of the greenhouse.', days: 6, status: 'COMPLETED', reply: 'Good idea. Please send it with the other photos.' }, { text: 'Opening hours are missing on the contact page.', days: 8, status: 'COMPLETED', reply: 'Noted. Please send me the hours.' }] },
  { id: 'demo-dental', title: 'Harbour Dental', category: 'Landing page', about: 'A calm clinic by the harbour', client: ['Ines Duarte', 'ines@harbourdental.example', '+1 555 0107'], age: 9, style: 'warm', joined: true, end: 'COMPLETED',
    request: 'We need a website for our dental clinic. It should have a home page, a services page and a contact page. Budget is $1,100 and it must launch by 1 December.',
    answers: { hosting: 'Please take care of both', logo: 'Everything is in the shared folder', finished: 'Patients find our number and opening hours', technology: 'No preference' },
    changes: [{ text: 'Use our new logo.', days: 10, status: 'COMPLETED', reply: 'Agreed. It is in the final site.' }, { text: 'Put the emergency number in the header.', days: 12, status: 'COMPLETED', reply: 'Done.' }] },
  { id: 'demo-opening', title: 'Bakery opening day', category: 'Landing page', about: 'The invitation to our first day', age: 20, style: 'fresh', joined: true, end: 'COMPLETED',
    request: 'We need a landing page for our opening day. It should have a map and a contact form. Budget is $300 and it must launch by 10 November.',
    answers: { page: 'One page', hosting: 'We own the domain', logo: 'Logo and text are ready', finished: 'Guests find the time and the way', technology: 'No preference' },
    changes: [{ text: 'Make the date bigger.', days: 22, status: 'COMPLETED', reply: 'Done.' }] },
  { id: 'demo-museum', title: 'Old Town Museum guide', category: 'Web app', about: 'An audio guide for visitors', client: ['Paul Renner', 'paul@oldtown-museum.example', '+1 555 0108'], age: 30, archived: true,
    request: 'We are looking for an audio guide for our museum. Visitors should be able to search for a painting. The budget is not decided yet.' },
];
export const DEMO_COUNT = SAMPLES.length;

/** Writes one sample. Running it again puts the sample back to its first state; the prototype keeps its address. */
async function seedSample(s: Sample) {
  const before = await readProject(s.id), [clientName, clientEmail, clientContact] = s.client ?? [DEMO_CLIENT.name, DEMO_CLIENT.email, '+1 555 0100'];
  const p = newProject(DEMO_DEVELOPER, { title: s.title, category: s.category, description: s.about, clientName, clientEmail, clientContact }, at(s.age + 6), s.id);
  p.originalRequest = s.request;
  if (!s.raw) {
    setAnalysis(p, validateAnalysis(ruleAnalysis(s.request), s.request), 'rules');
    const answerTo = (q: string) => Object.entries(s.answers ?? {}).find(([word]) => q.toLowerCase().includes(word))?.[1];
    if (s.waiting) p.replyText = p.questions.reduce((text, { question }) => text.replace(`${question}\n   Answer: `, `${question}\n   Answer: ${answerTo(question) ?? ''}`), p.draftMessage);
    else {
      const answers = p.questions.flatMap(({ question }) => { const answer = answerTo(question); return answer ? [{ question, answer }] : []; });
      if (answers.length) {
        const { note, ...next } = applyAnswers(p, answers, null, createId);
        Object.assign(p, next, { answers, replyNote: note, draftMessage: buildDraft(p.clientName, next.questions) });
      }
    }
    p.checklist.forEach((c, i) => { c.done = !!s.end || i < (s.done ?? 0); });
  }
  if (s.style) {
    const token = before?.prototype?.token ?? newToken(), made = buildPrototype(p.title, p.description, p.brief);
    await store().set(prototypeKey(token), s.id);
    p.prototype = { ...made, token, style: s.style, briefVersion: p.versions.brief, revision: (before?.prototype?.revision ?? 0) + 1 };
    p.deployment = { url: prototypePath(token, 'home'), embedStatus: 'EMBEDDABLE', scriptDetected: true, pages: made.pages.map((x) => ({ path: prototypePath(token, x.id), label: x.label })) };
  } else if (s.site) {
    p.deployment = {
      url: DEMO_SITE, embedStatus: 'EMBEDDABLE', scriptDetected: false,
      pages: [{ path: DEMO_SITE, label: 'Home' }, { path: '/demo-site/menu.html', label: 'Menu' }, { path: '/demo-site/contact.html', label: 'Contact' }],
    };
  }
  const member = s.client ? `${s.id}-client` : DEMO_CLIENT.id;
  if (s.joined) p.members = [member];
  if (s.signed !== undefined) p.signedBriefs = [{ version: 1, brief: structuredClone(p.brief), briefVersion: p.versions.brief, signedBy: clientName, signedById: member, signedAt: at(s.signed) }];
  for (const [i, c] of (s.changes ?? []).entries()) {
    const photo = c.photo ? DEMO_PHOTOS[c.photo] : undefined, imageId = photo ? `demo-photo-${c.photo}` : null;
    if (photo && imageId) await store().set(imageKey(imageId), JSON.stringify({ projectId: s.id, type: 'image/jpeg', data: photo.data }));
    p.feedback.push({
      id: `${s.id}-${i}`, authorId: member, text: c.text, status: c.status ?? 'PENDING', response: c.reply ?? '', createdAt: at(c.days), imageId,
      mark: photo ? { ...photo.mark, pagePath: p.prototype ? prototypePath(p.prototype.token, photo.page) : photo.page } : null,
    });
    // Changes sent before the brief was signed were never checked.
    const f = p.feedback.at(-1)!, scope = s.signed !== undefined && c.days < s.signed ? checkScope(p, f.text, f.mark?.pagePath ?? null) : null;
    f.scope = scope;
    f.decision = scope?.verdict === 'NEW' && c.decline ? { status: 'DECLINED', reason: c.decline, by: DEMO_DEVELOPER.name, at: at(c.days - 0.2) } : null;
    f.history = [{ at: f.createdAt, by: clientName, text: 'Sent' }, ...(scope ? [{ at: f.createdAt, by: 'Align', text: scopeNote(scope) }] : []), ...(f.decision ? [{ at: f.decision.at, by: f.decision.by, text: `Declined as additional work: ${f.decision.reason}` }] : [])];
    const after = c.after !== undefined && c.photo ? DEMO_AFTER[c.photo] : undefined;
    if (after) {
      const proof = { round: 1, imageId: `demo-after-${c.photo}`, source: 'UPLOAD' as const, by: DEMO_DEVELOPER.name, at: at(c.after!), decision: null };
      await store().set(imageKey(proof.imageId), JSON.stringify({ projectId: s.id, type: 'image/jpeg', data: after }));
      f.proofs = [proof];
      f.history.push({ at: proof.at, by: proof.by, text: statusNote('COMPLETED') }, { at: proof.at, by: proof.by, text: 'Updated photo 1 added (uploaded)' });
    }
  }
  p.status = s.end ?? (p.deployment ? 'IN_REVIEW' : 'PLANNING');
  if (s.end === 'COMPLETED') p.approval = { by: clientName, at: at(s.age) };
  p.archived = !!s.archived;
  p.updatedAt = at(s.age);
  await insertProject(p);
  const kept = new Set(photosOf(p.feedback)), extra = photosOf(before?.feedback ?? []).filter((x) => !kept.has(x));
  if (extra.length) await store().del(...extra.map(imageKey));
}

/** Change this when the samples change, so that a running installation gets the new ones. */
const FRESH = 'demo:fresh:5';
async function seed() {
  for (const s of SAMPLES) await seedSample(s);
  await store().set(FRESH, '1', { ttl: 86_400 });
}

/** Puts the samples back once a day, so their dates stay recent. Projects that visitors created are left alone. Running twice at once is harmless. */
export async function ensureDemo() {
  const p = await readProject(DEMO_PROJECT);
  if (!p || p.archived || !p.members.includes(DEMO_CLIENT.id) || !(await store().get(FRESH))) return seed();
  // Someone approved it earlier: the next visitor can try that step again.
  const a = await readProject(DEMO_APPROVAL), sample = SAMPLES.find((s) => s.id === DEMO_APPROVAL)!;
  if (!a || a.archived || (a.approval && Date.now() - Date.parse(a.approval.at) > 15 * 60_000)) await seedSample(sample);
}

export async function resetDemo(user: SessionUser) {
  if (user.id !== DEMO_DEVELOPER.id) throw new AppError('Only the demo developer can reset the demo data.');
  for (const p of await projectsOf(user)) await deleteProject(p);
  await seed();
}
