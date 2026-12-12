import { beforeAll, describe, expect, it } from 'vitest';
import { rateLimit } from '@/lib/rate-limit';
import { store } from '@/lib/store';
import * as analyzer from '@/services/analyzer';
import { DEMO_APPROVAL, DEMO_COUNT, DEMO_PROJECT, ensureDemo, resetDemo } from '@/services/demo';
import * as projects from '@/services/projects';
import { addProof, decideChange } from '@/services/proof';
import { getProject, projectsOf, updateProjectDoc } from '@/services/repo';
import * as review from '@/services/review';
import * as scope from '@/services/scope';
import { changePassword, DEMO_CLIENT, DEMO_DEVELOPER, DEMO_PASSWORD, findUser, signIn, signUp, updateProfile } from '@/services/users';
import type { SessionUser } from '@/types';

// Runs on the in-memory store, or on a throwaway Redis when KV_REST_API_URL and KV_REST_API_TOKEN are set.
const APP = 'https://app.com';
const REQ = 'We need a modern website. It should have a home page and a menu page. Customers must order with a payment system.';
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
let dev: SessionUser, dev2: SessionUser, client: SessionUser, other: SessionUser, pid: string;
const person = (name: string, role: SessionUser['role']) =>
  signUp({ name, email: `${name}@Test.dev`, password: 'password1', role }) as Promise<SessionUser>;
const input = { title: 'Shop', category: 'Website', clientName: 'Cleo', clientEmail: 'CLIENT@test.dev' };
const deploy = () => updateProjectDoc(pid, null, (p) => { p.deployment = { url: 'https://example.com/', embedStatus: 'EMBEDDABLE', scriptDetected: false, pages: [{ path: '/', label: 'Home' }] }; });

beforeAll(async () => {
  dev = await person('dev', 'DEVELOPER');
  dev2 = await person('dev2', 'DEVELOPER');
  client = await person('client', 'CLIENT');
  other = await person('other', 'CLIENT');
  pid = (await projects.createProject(dev, input)).id;
}, 60_000);

describe('store', () => {
  it('claims keys once, expires them and never loses a concurrent edit', async () => {
    const s = store();
    expect([await s.set('t:a', '1', { nx: true, ttl: 1 }), await s.set('t:a', '2', { nx: true })]).toEqual([true, false]);
    await new Promise((r) => setTimeout(r, 1300));
    expect(await s.mget(['t:a', 't:none'])).toEqual([null, null]);
    await Promise.all(Array.from({ length: 5 }, () => updateProjectDoc(pid, dev, (p) => { p.description += 'x'; })));
    expect((await getProject(pid, dev)).description).toBe('xxxxx');
  });
});

describe('auth', () => {
  it('signs in, gives one generic error, rejects duplicates and weak passwords', async () => {
    expect((await signIn({ email: 'DEV@test.dev', password: 'password1' })).id).toBe(dev.id);
    await expect(signIn({ email: 'dev@test.dev', password: 'nope' })).rejects.toThrow('Invalid email or password.');
    await expect(signIn({ email: 'ghost@test.dev', password: 'nope' })).rejects.toThrow('Invalid email or password.');
    await expect(person('dev', 'CLIENT')).rejects.toThrow('already exists');
    await expect(signUp({ name: 'x', email: 'x@x.dev', password: 'short', role: 'CLIENT' })).rejects.toThrow();
  });
  it('invalidates old sessions on password change', async () => {
    await expect(changePassword(other, { current: 'wrong', next: 'password2' })).rejects.toThrow('not correct');
    expect((await changePassword(other, { current: 'password1', next: 'password2' })).sessionVersion).toBe(1);
  });
  it('rate limits atomically', async () => {
    const r = await Promise.allSettled(Array.from({ length: 8 }, () => rateLimit('t', 5, 60)));
    expect(r.filter((x) => x.status === 'rejected')).toHaveLength(3);
  });
});

describe('analyzer', () => {
  it('analyses, saves sections with version checks and keeps ids', async () => {
    await expect(analyzer.runAnalysis(pid, dev, 'too short')).rejects.toThrow('longer');
    const s = await analyzer.runAnalysis(pid, dev, REQ);
    expect(s.requirements.filter((r) => r.kind === 'CONFIRMED').map((r) => r.text)).toEqual(['Website', 'Home page', 'Menu page', 'Customers must order with a payment system']);
    await analyzer.saveBrief(pid, dev, { ...s.brief, deliverables: 'Mine' }, s.versions.brief);
    await expect(analyzer.saveBrief(pid, dev, s.brief, s.versions.brief)).rejects.toThrow('another tab');
    const list = s.checklist.map(({ id, title }, i) => ({ id, title, done: i === 0 }));
    await analyzer.saveChecklist(pid, dev, [...list, { id: 'manual-item-1', title: 'Manual', done: false }], s.versions.checklist);
    const again = await analyzer.getAnalyzer(pid, dev);
    expect(again.brief.deliverables).toBe('Mine');
    expect(again.checklist.map((c) => [c.done, c.auto])).toEqual([[true, true], [false, true], [false, true], [false, true], [false, false]]);
  });
  it('updates from a reply in rounds and changes nothing without answers', async () => {
    const before = await analyzer.getAnalyzer(pid, dev);
    await expect(analyzer.applyReply(pid, dev, before.draftMessage)).rejects.toThrow('No answers');
    const s = await analyzer.applyReply(pid, dev, '1. What budget range should I plan for?\nAnswer: 500 USD');
    expect(s.brief.constraints).toBe('Budget: 500 USD');
    expect(s.questions).toHaveLength(before.questions.length - 1);
    expect(s.checklist[0]?.done).toBe(true);
    const s2 = await analyzer.applyReply(pid, dev, '1. Who will provide the domain and hosting?\nAnswer: me');
    expect(s2.brief.responsibilities).toBe('Domain and hosting: me');
    expect((await getProject(pid, dev)).answers).toHaveLength(2);
  });
  it('re-analysis keeps manual brief fields and ticked or manual checklist items', async () => {
    const s = await analyzer.runAnalysis(pid, dev, REQ + ' We also need a gallery.');
    expect(s.brief.deliverables).toBe('Mine');
    expect(s.checklist.map((c) => c.title)).toEqual(expect.arrayContaining(['Manual', 'Gallery']));
    expect((await getProject(pid, dev)).answers).toEqual([]);
    expect(s.analyzedBy).toBe('rules');
  });
});

describe('a changed request', () => {
  it('leaves nothing behind from the old one', async () => {
    const id = (await projects.createProject(dev2, input)).id;
    await analyzer.runAnalysis(id, dev2, 'I want a logo and business cards. I will send the photos. Budget is $300.');
    const s = await analyzer.runAnalysis(id, dev2, 'We need a website with a gallery. No blog please, thank you.');
    expect([s.brief.deliverables, s.brief.responsibilities, s.brief.constraints]).toEqual(['Website', '', 'No blog please']);
    expect(s.checklist.map((c) => c.title)).toEqual(['Website', 'Gallery']);
  });
});

describe('invitations and access', () => {
  it('needs a URL, matches the email, works once and can be replaced', async () => {
    await expect(review.createInvitation(pid, dev)).rejects.toThrow('URL first');
    await deploy();
    const old = await review.createInvitation(pid, dev);
    const { token } = await review.createInvitation(pid, dev);
    expect(JSON.stringify(await getProject(pid, dev))).not.toContain(token);
    await expect(review.acceptInvitation(old.token, client)).rejects.toThrow('invalid');
    await expect(review.acceptInvitation(token, other)).rejects.toThrow('different client email');
    await expect(review.acceptInvitation(token, dev)).rejects.toThrow('different client email');
    await expect(review.clientProject(pid, client, APP)).rejects.toThrow('Not found');
    expect(await Promise.all([review.acceptInvitation(token, client), review.acceptInvitation(token, client)])).toEqual([pid, pid]);
    await expect(review.acceptInvitation(token, other)).rejects.toThrow('invalid');
    expect(await review.clientProjects(client)).toHaveLength(1);
    expect((await review.developerReview(pid, dev, APP)).joined).toBe(true);
  });
  it('rejects expired links', async () => {
    const { token } = await review.createInvitation(pid, dev);
    await updateProjectDoc(pid, dev, (p) => { p.invite!.expiresAt = new Date(0).toISOString(); p.members = []; });
    await expect(review.acceptInvitation(token, client)).rejects.toThrow('expired');
    await updateProjectDoc(pid, dev, (p) => { p.members = [client.id]; });
  });
  it('hides the project from everyone else, for every operation', async () => {
    const mark = null, fb = { submitKey: 'key-foreign', text: 'x', mark };
    for (const attempt of [
      () => projects.projectRow(pid, dev2), () => projects.updateProject(pid, dev2, input), () => projects.setArchived(pid, dev2, true),
      () => analyzer.getAnalyzer(pid, dev2), () => analyzer.runAnalysis(pid, dev2, REQ), () => analyzer.applyReply(pid, dev2, '1. a\nAnswer: b'),
      () => analyzer.saveChecklist(pid, dev2, [], 0), () => analyzer.saveRequest(pid, dev2, { originalRequest: '', replyText: '' }),
      () => review.developerReview(pid, dev2, APP), () => review.createInvitation(pid, dev2), () => review.markReady(pid, dev2),
      () => review.reportBlocked(pid, dev2), () => review.saveDeployment(pid, dev2, 'https://example.com', 'https://app.com'),
      () => review.developerReview(pid, client, APP), () => review.clientProject(pid, other, APP), () => review.clientProject(pid, dev2, APP),
      () => review.photoTarget(pid, other, APP), () => review.photoTarget(pid, dev2, APP), () => review.approveProject(pid, other), () => review.approveProject(pid, dev), () => review.markReady(pid, client), () => analyzer.saveRequest(pid, client, { originalRequest: '', replyText: '' }), () => analyzer.saveChecklist(pid, client, [], 0), () => projects.updateProject(pid, client, input), () => projects.setArchived(pid, client, true), () => review.submitFeedback(pid, other, fb, null),
    ]) await expect(attempt(), attempt.toString()).rejects.toThrow('Not found');
  });
});

describe('feedback and approval', () => {
  const mark = { shape: 'BOX', left: 100, top: 900, width: 200, height: 80, device: 'DESKTOP', viewW: 1280, pageH: 3000, pagePath: '/menu' };
  it('stores feedback once with its picture, and protects the picture', async () => {
    const fb = { submitKey: 'key-00000001', text: 'Bigger button', mark };
    await review.submitFeedback(pid, client, fb, JPEG);
    await review.submitFeedback(pid, client, fb, JPEG);
    await expect(review.submitFeedback(pid, client, { ...fb, submitKey: 'key-00000002' }, new TextEncoder().encode('<html>'))).rejects.toThrow('JPEG');
    await expect(review.submitFeedback(pid, client, { ...fb, submitKey: 'key-00000003', mark: { ...mark, pagePath: '//evil' } }, null)).rejects.toThrow();
    const list = (await review.developerReview(pid, dev, APP)).feedback;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ number: 1, status: 'PENDING', mark });
    const aid = list[0]!.imageId!;
    expect(new Uint8Array((await review.getImage(aid, client)).data)).toEqual(JPEG);
    expect((await review.getImage(aid, dev)).type).toBe('image/jpeg');
    await expect(review.getImage(aid, dev2)).rejects.toThrow('Not found');
    await expect(review.getImage(aid, other)).rejects.toThrow('Not found');
    await expect(review.updateFeedback(pid, list[0]!.id, dev2, { status: 'COMPLETED' })).rejects.toThrow('Not found');
    await expect(review.updateFeedback(pid, list[0]!.id, client, { status: 'COMPLETED' })).rejects.toThrow('Not found');
    await review.updateFeedback(pid, list[0]!.id, dev, { status: 'IN_PROGRESS', response: 'On it' });
    expect((await review.clientProject(pid, client, APP)).feedback[0]).toMatchObject({ status: 'IN_PROGRESS', response: 'On it' });
  });
  it('does not open a change from an earlier website on the new one', async () => {
    const seen = async () => (await review.developerReview(pid, dev, APP)).feedback[0]!.elsewhere;
    const move = (url: string, path: string) => updateProjectDoc(pid, null, (p) => { p.deployment = { ...p.deployment!, url, pages: [{ path, label: 'Home' }] }; });
    expect(await seen()).toBe(false);
    await move('https://new.example.com/', '/');
    expect(await seen()).toBe(true);
    await move('https://new.example.com/', '/menu');
    expect(await seen()).toBe(false);
    await deploy();
  });
  it('hides archived projects from the client and makes them read-only', async () => {
    await projects.setArchived(pid, dev, true);
    await expect(review.clientProject(pid, client, APP)).rejects.toThrow('Not found');
    await expect(review.markReady(pid, dev)).rejects.toThrow('archived');
    await projects.setArchived(pid, dev, false);
  });
  it('can only be approved once, when ready, and is locked afterwards', async () => {
    await expect(review.approveProject(pid, client)).rejects.toThrow('not ready');
    await review.markReady(pid, dev);
    await review.reopenReview(pid, dev);
    await expect(review.approveProject(pid, client)).rejects.toThrow('not ready');
    await review.markReady(pid, dev);
    // Before and After Proof: the marked change must be accepted first.
    await expect(review.approveProject(pid, client)).rejects.toThrow('Still open: #1');
    await addProof(pid, 'key-00000001', dev, { source: 'CAPTURE' }, JPEG);
    await decideChange(pid, 'key-00000001', client, { status: 'ACCEPTED', round: 1 });
    const r = await Promise.allSettled([review.approveProject(pid, client), review.approveProject(pid, client)]);
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    expect((await getProject(pid, dev)).approval?.by).toBe('client');
    expect((await projects.dashboard(dev)).stats).toEqual({ total: 1, active: 0, awaiting: 0, completed: 1 });
    await expect(review.submitFeedback(pid, client, { submitKey: 'key-00000009', text: 'late', mark: null }, null)).rejects.toThrow('completed');
    await expect(analyzer.runAnalysis(pid, dev, REQ)).rejects.toThrow('completed');
  });
  it('removes access when a project moves to another client', async () => {
    pid = (await projects.createProject(dev, input)).id;
    await deploy();
    await review.acceptInvitation((await review.createInvitation(pid, dev)).token, client);
    await projects.updateProject(pid, dev, { ...input, clientEmail: 'other@test.dev' });
    await expect(review.clientProject(pid, client, APP)).rejects.toThrow('Not found');
  });
});

describe('demo data', () => {
  it('has fixed accounts, and is reset only by the demo developer', async () => {
    await Promise.all([ensureDemo(), ensureDemo()]);
    expect((await signIn({ email: DEMO_CLIENT.email, password: DEMO_PASSWORD })).id).toBe(DEMO_CLIENT.id);
    expect((await review.clientProject(DEMO_PROJECT, DEMO_CLIENT, APP)).deployment?.url).toBe(`${APP}/demo-site/index.html`);
    await expect(resetDemo(dev)).rejects.toThrow('Only the demo developer');
    await projects.createProject(DEMO_DEVELOPER, input);
    await resetDemo(DEMO_DEVELOPER);
    expect(await projectsOf(DEMO_DEVELOPER)).toHaveLength(DEMO_COUNT);
    expect(await projectsOf(dev)).toHaveLength(2);
    await expect(signUp({ name: 'x', email: DEMO_CLIENT.email, password: 'password1', role: 'CLIENT' })).rejects.toThrow('already exists');
    await expect(changePassword(DEMO_DEVELOPER, { current: DEMO_PASSWORD, next: 'password9' })).rejects.toThrow('demo account');
  });
  it('has a sample for every step, status and list', async () => {
    await resetDemo(DEMO_DEVELOPER);
    const d = await projects.dashboard(DEMO_DEVELOPER), all = await projectsOf(DEMO_DEVELOPER);
    expect(d.path.filter((s) => s.count === 0)).toEqual([]);
    for (const s of ['PLANNING', 'IN_REVIEW', 'READY_FOR_APPROVAL', 'COMPLETED', 'ARCHIVED']) expect(projects.filterProjects(all, { status: s }).length, s).toBeGreaterThan(0);
    expect(new Set(all.map((p) => p.category)).size).toBe(5);
    expect((await projectsOf(DEMO_CLIENT)).map((p) => p.status).sort()).toEqual(['COMPLETED', 'IN_REVIEW', 'READY_FOR_APPROVAL']);
    // Nothing in a sample brief comes from anywhere but its request and answers.
    for (const p of all) for (const l of p.brief.deliverables.split('\n').filter(Boolean)) expect(p.originalRequest.toLowerCase(), p.title).toContain(l.toLowerCase());
    // The bakery's reply is ready to be applied and settles everything.
    const bakery = await analyzer.getAnalyzer(DEMO_PROJECT, DEMO_DEVELOPER);
    expect((await analyzer.applyReply(DEMO_PROJECT, DEMO_DEVELOPER, bakery.replyText)).questions).toEqual([]);
    // Photos belong to their project and can be opened by its client.
    const marked = (await projectsOf(DEMO_CLIENT)).flatMap((p) => p.feedback.filter((f) => f.mark));
    expect(marked).toHaveLength(3);
    for (const f of marked) expect((await review.getImage(f.imageId!, DEMO_CLIENT)).data.length).toBeGreaterThan(5000);
    // The loyalty card waits with a finished change: the client compares the photos, accepts it, then approves the project.
    const waiting = (await review.clientProject(DEMO_APPROVAL, DEMO_CLIENT, APP)).feedback.find((f) => f.mark)!;
    expect(waiting).toMatchObject({ acceptance: 'REVIEW', proof: { round: 1 } });
    expect((await review.getImage(waiting.proof!.imageId, DEMO_CLIENT)).data.length).toBeGreaterThan(5000);
    await expect(review.approveProject(DEMO_APPROVAL, DEMO_CLIENT)).rejects.toThrow('Still open: #2');
    await decideChange(DEMO_APPROVAL, waiting.id, DEMO_CLIENT, { status: 'ACCEPTED', round: 1 });
    await review.approveProject(DEMO_APPROVAL, DEMO_CLIENT);
    await expect(review.approveProject(DEMO_APPROVAL, DEMO_CLIENT)).rejects.toThrow('not ready');
  });
  it('frees the old email address when it is changed', async () => {
    await expect(updateProfile(dev2, { name: 'Two', email: 'dev@test.dev' })).rejects.toThrow('already exists');
    await updateProfile(dev2, { name: 'Two', email: 'two@test.dev' });
    expect((await findUser(dev2.id))?.email).toBe('two@test.dev');
    await expect(signIn({ email: 'dev2@test.dev', password: 'password1' })).rejects.toThrow('Invalid');
    expect((await signIn({ email: 'two@test.dev', password: 'password1' })).id).toBe(dev2.id);
  });
});

describe('scope guard', () => {
  let id: string;
  const send = (submitKey: string, text: string, pagePath: string | null = null) =>
    review.submitFeedback(id, client, { submitKey, text, mark: pagePath && { shape: 'BOX', left: 0, top: 0, width: 50, height: 50, device: 'DESKTOP', viewW: 1280, pageH: 2000, pagePath } }, null);
  const item = async (key: string) => (await review.developerReview(id, dev2, APP)).feedback.find((f) => f.id === key)!;

  beforeAll(async () => {
    id = (await projects.createProject(dev2, input)).id;
    await analyzer.runAnalysis(id, dev2, REQ + ' No blog please.');
    await updateProjectDoc(id, null, (p) => { p.deployment = { url: 'https://example.com/', embedStatus: 'EMBEDDABLE', scriptDetected: false, pages: [{ path: '/', label: 'Home' }] }; });
    await review.acceptInvitation((await review.createInvitation(id, dev2)).token, client);
  });

  it('checks nothing before the client signs', async () => {
    expect(await send('scope-before', 'We also need a gallery.')).toBeNull();
    expect(await item('scope-before')).toMatchObject({ scope: null, needsDecision: false });
    expect((await review.developerReview(id, dev2, APP)).signature).toMatchObject({ signed: null, canSign: true });
  });

  it('lets only the invited client sign the brief they saw, once per version', async () => {
    const { signature } = await review.clientProject(id, client, APP);
    await expect(scope.signBrief(id, client, { briefVersion: signature.briefVersion - 1 })).rejects.toThrow('changed the brief');
    await expect(scope.signBrief(id, dev2, { briefVersion: signature.briefVersion })).rejects.toThrow('Not found');
    await expect(scope.signBrief(id, other, { briefVersion: signature.briefVersion })).rejects.toThrow('Not found');
    const r = await Promise.allSettled([scope.signBrief(id, client, signature), scope.signBrief(id, client, signature)]);
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    await expect(scope.signBrief(id, client, signature)).rejects.toThrow('already signed');
    const p = await getProject(id, dev2);
    expect(p.signedBriefs).toHaveLength(1);
    expect(p.signedBriefs![0]).toMatchObject({ version: 1, signedBy: 'client', signedById: client.id, brief: p.brief });
    expect((await review.clientProject(id, client, APP)).signature).toMatchObject({ changed: false, canSign: false, signed: { version: 1 } });
  });

  it('compares every new request with the signed brief and shows the evidence line', async () => {
    expect(await send('scope-menu', 'The text is too small here.', '/menu')).toMatchObject({ verdict: 'IN_BRIEF', line: 'Menu page', signedVersion: 1 });
    expect(await send('scope-login', 'We also need a login area for members.')).toMatchObject({ verdict: 'NEW', line: null, excluded: false });
    expect(await send('scope-blog', 'Can you add a blog?')).toMatchObject({ verdict: 'NEW', line: 'No blog please', excluded: true });
    // The client sees the same verdict and evidence.
    const seen = (await review.clientProject(id, client, APP)).feedback.find((f) => f.id === 'scope-blog')!;
    expect(seen).toMatchObject({ scope: { verdict: 'NEW', line: 'No blog please' }, needsDecision: true, decision: null });
    expect(seen.history.map((h) => h.text)).toEqual(['Sent', 'Checked against signed brief v1: New request (“No blog please”)']);
  });

  it('keeps a new request from becoming work until the developer accepts it', async () => {
    await expect(review.updateFeedback(id, 'scope-login', dev2, { status: 'IN_PROGRESS' })).rejects.toThrow('Accept or decline');
    await expect(review.updateFeedback(id, 'scope-login', dev2, { status: 'COMPLETED' })).rejects.toThrow('Accept or decline');
    await review.updateFeedback(id, 'scope-menu', dev2, { status: 'IN_PROGRESS' });
    await expect(scope.decideRequest(id, 'scope-menu', dev2, { status: 'ACCEPTED' })).rejects.toThrow('needs no decision');
    await expect(scope.decideRequest(id, 'scope-login', client, { status: 'ACCEPTED' })).rejects.toThrow('Not found');
    await expect(scope.decideRequest(id, 'scope-login', dev, { status: 'ACCEPTED' })).rejects.toThrow('Not found');
    await expect(scope.decideRequest(id, 'scope-login', dev2, { status: 'MAYBE' })).rejects.toThrow();
    await expect(scope.decideRequest(id, 'nope', dev2, { status: 'ACCEPTED' })).rejects.toThrow('Not found');

    await expect(scope.decideRequest(id, 'scope-blog', dev2, { status: 'DECLINED', reason: ' ' })).rejects.toThrow('why');
    await scope.decideRequest(id, 'scope-blog', dev2, { status: 'DECLINED', reason: 'The signed brief says no blog.' });
    await expect(review.updateFeedback(id, 'scope-blog', dev2, { status: 'IN_PROGRESS' })).rejects.toThrow('declined');

    await scope.decideRequest(id, 'scope-login', dev2, { status: 'ACCEPTED', reason: 'Extra: 2 days, $200' });
    await review.updateFeedback(id, 'scope-login', dev2, { status: 'IN_PROGRESS', response: 'Started' });
    await expect(scope.decideRequest(id, 'scope-login', dev2, { status: 'DECLINED', reason: 'No' })).rejects.toThrow('already started');

    const list = (await review.clientProject(id, client, APP)).feedback, get = (k: string) => list.find((f) => f.id === k)!;
    expect(get('scope-blog')).toMatchObject({ status: 'PENDING', needsDecision: true, decision: { status: 'DECLINED', reason: 'The signed brief says no blog.', by: 'dev2' } });
    expect(get('scope-login')).toMatchObject({ status: 'IN_PROGRESS', needsDecision: false, decision: { status: 'ACCEPTED', reason: 'Extra: 2 days, $200' } });
    expect(get('scope-login').history.map((h) => h.text)).toEqual([
      'Sent', 'Checked against signed brief v1: New request', 'Accepted as additional work: Extra: 2 days, $200', 'Status: In progress', 'Replied',
    ]);
  });

  it('keeps the signed version when the brief changes, until the client signs again', async () => {
    const v1 = structuredClone((await getProject(id, dev2)).signedBriefs![0]!.brief);
    const s = await analyzer.getAnalyzer(id, dev2);
    await analyzer.saveBrief(id, dev2, { ...s.brief, pages: `${s.brief.pages}\nGallery page` }, s.versions.brief);
    const after = await review.clientProject(id, client, APP);
    expect(after.signature).toMatchObject({ changed: true, canSign: true, signed: { version: 1, brief: v1 } });
    // Still compared with version 1, which has no gallery.
    expect(await send('scope-blog2', 'Make the gallery photos bigger.')).toMatchObject({ verdict: 'NEW', signedVersion: 1 });
    await scope.signBrief(id, client, after.signature);
    expect(await send('scope-blog3', 'Make the gallery photos bigger.')).toMatchObject({ verdict: 'IN_BRIEF', line: 'Gallery page', signedVersion: 2 });
    const p = await getProject(id, dev2);
    expect(p.signedBriefs!.map((b) => b.version)).toEqual([1, 2]);
    expect(p.signedBriefs![0]!.brief).toEqual(v1);
    expect(p.feedback.find((f) => f.id === 'scope-blog2')!.scope!.signedVersion).toBe(1);
  });

  it('cannot be signed or decided once the project is archived', async () => {
    await projects.setArchived(id, dev2, true);
    await expect(scope.decideRequest(id, 'scope-blog2', dev2, { status: 'ACCEPTED' })).rejects.toThrow('archived');
    await projects.setArchived(id, dev2, false);
  });

  it('has a signed sample with a checked and a declined request in the demo', async () => {
    await resetDemo(DEMO_DEVELOPER);
    const r = await review.developerReview('demo-photo', DEMO_DEVELOPER, APP);
    expect(r.signature.signed?.version).toBe(1);
    expect(r.feedback.map((f) => [f.scope?.verdict ?? null, f.decision?.status ?? null])).toEqual([
      ['IN_BRIEF', null], ['NEW', 'DECLINED'], ['NEW', null], [null, null],
    ]);
  });
});
