import { validateAnalysis } from '@/lib/ai/evidence';
import { ruleAnalysis } from '@/lib/ai/rules';
import { AppError } from '@/lib/errors';
import type { SessionUser } from '@/types';
import { setAnalysis } from './analyzer';
import { newProject } from './projects';
import { deleteProject, insertProject, projectsOf, readProject } from './repo';
import { DEMO_CLIENT, DEMO_DEVELOPER } from './users';

export const DEMO_PROJECT = 'demo-project';
/** Stored instead of a full address, so the demo works on whatever domain the app is deployed to. */
export const DEMO_SITE = '/demo-site/index.html';

const REQUEST =
  'We need a modern website for our bakery. It should have a home page, a menu page and a contact page. Customers must be able to order cakes online with a payment system. The site should be fast and user-friendly. Please finish ASAP.';

async function seed() {
  const at = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60_000).toISOString();
  const p = newProject(DEMO_DEVELOPER, {
    title: 'Bakery Website (Demo data)', category: 'Website', description: 'Sample project so you can explore the app. Demo data.',
    clientName: DEMO_CLIENT.name, clientEmail: DEMO_CLIENT.email, clientContact: '',
  }, at(0), DEMO_PROJECT);
  p.originalRequest = REQUEST;
  setAnalysis(p, validateAnalysis(ruleAnalysis(REQUEST), REQUEST), 'rules');
  p.status = 'IN_REVIEW';
  p.members = [DEMO_CLIENT.id];
  p.deployment = {
    url: DEMO_SITE, embedStatus: 'EMBEDDABLE', scriptDetected: false,
    pages: [{ path: '/demo-site/index.html', label: 'Home' }, { path: '/demo-site/menu.html', label: 'Menu' }, { path: '/demo-site/contact.html', label: 'Contact' }],
  };
  const note = { authorId: DEMO_CLIENT.id, mark: null, imageId: null };
  p.feedback = [
    { ...note, id: 'demo-feedback-2', text: 'Please make the order button larger on mobile.', status: 'PENDING', createdAt: at(5), response: '' },
    { ...note, id: 'demo-feedback-1', text: 'Add prices next to each cake on the menu page.', status: 'IN_PROGRESS', createdAt: at(65), response: 'Working on it, will redeploy tomorrow.' },
  ];
  await insertProject(p);
}

/** Creates the demo project if it is missing. The id is fixed, so running twice at once is harmless. */
export async function ensureDemo() {
  const p = await readProject(DEMO_PROJECT);
  if (!p || p.archived || !p.members.includes(DEMO_CLIENT.id)) await seed();
}

export async function resetDemo(user: SessionUser) {
  if (user.id !== DEMO_DEVELOPER.id) throw new AppError('Only the demo developer can reset the demo data.');
  for (const p of await projectsOf(user)) await deleteProject(p);
  await seed();
}
