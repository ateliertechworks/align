import { INVITE_DAYS } from '@/lib/config';
import { AppError, NotFoundError } from '@/lib/errors';
import { createId } from '@/lib/id';
import { validateImage } from '@/lib/image';
import { store } from '@/lib/store';
import { hashToken, newToken } from '@/lib/tokens';
import { inspectSite } from '@/lib/url/inspect-site';
import { pageUrl, samePage } from '@/lib/url/page-path';
import { parsePublicUrl } from '@/lib/url/public-url';
import { feedbackSchema, feedbackUpdateSchema } from '@/lib/validation';
import type { FeedbackView, SessionUser } from '@/types';
import { assertEditable, getProject, imageKey, isLocked, linkProject, projectsOf, readProject, updateProjectDoc, type Project } from './repo';
import { acceptanceView, approvalGate, isAccepted } from './proof';
import { checkScope, log, needsDecision, scopeNote, signatureOf, statusNote } from './scope';

/* ---- What the two review screens show ---- */

const isPrototype = (p: Project) => !!p.prototype && !!p.deployment?.url.startsWith(`/p/${p.prototype.token}/`);
const site = (p: Project, origin: string) => p.deployment && { ...p.deployment, url: new URL(p.deployment.url, origin).href, revision: isPrototype(p) ? p.prototype!.revision : 0 };
/** Pages that this app serves itself: the demo website and prototypes. They are stored without a domain. */
const isOwn = (path: string) => /^\/(demo-site|p)\//.test(path);
const siteOf = (p: Project) => (!p.deployment || p.deployment.url.startsWith('/') ? null : new URL(p.deployment.url).origin);
/** The change was marked on a website that has been replaced since, and the new one is not known to have that page. */
function isElsewhere(p: Project, f: Project['feedback'][number]) {
  const path = f.mark?.pagePath, now = siteOf(p);
  if (!path || !p.deployment || p.deployment.pages.some((x) => samePage(x.path, path))) return false;
  return f.site === undefined ? isOwn(path) !== (now === null) : f.site !== now;
}
const feedbackOf = (p: Project): FeedbackView[] =>
  p.feedback.map((f, i) => ({
    id: f.id, number: p.feedback.length - i, text: f.text, status: f.status, createdAt: f.createdAt, mark: f.mark, imageId: f.imageId, response: f.response, elsewhere: isElsewhere(p, f),
    scope: f.scope ?? null, decision: f.decision ?? null, needsDecision: needsDecision(f), ...acceptanceView(f), history: f.history ?? [],
  }));

export async function developerReview(id: string, user: SessionUser, origin: string) {
  const p = await getProject(id, user, 'DEVELOPER');
  return {
    projectId: id, status: p.status, locked: isLocked(p), client: { name: p.clientName, email: p.clientEmail }, joined: p.members.length > 0,
    deployment: site(p, origin), inviteExpiresAt: p.invite && new Date(p.invite.expiresAt) > new Date() ? p.invite.expiresAt : null,
    approval: p.approval, feedback: feedbackOf(p), analyzed: p.analyzed, signature: signatureOf(p),
    gate: approvalGate(p), prototype: isPrototype(p) ? { style: p.prototype!.style, outdated: p.prototype!.briefVersion !== p.versions.brief } : null,
  };
}
export type DeveloperReview = Awaited<ReturnType<typeof developerReview>>;

export async function clientProject(id: string, user: SessionUser, origin: string) {
  const p = await getProject(id, user, 'CLIENT');
  return {
    projectId: id, title: p.title, status: p.status, developerName: p.developerName, deployment: site(p, origin), isPrototype: isPrototype(p),
    brief: p.brief, approval: p.approval, feedback: feedbackOf(p), signature: signatureOf(p), gate: approvalGate(p),
  };
}
export type ClientProject = Awaited<ReturnType<typeof clientProject>>;

/** What the client can do next in a project. `mine` is false while the developer has to act first. */
function clientTask(p: Project): { text: string; button: string; mine: boolean } {
  const gate = approvalGate(p), many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
  const toCheck = p.feedback.filter((f) => { const a = acceptanceView(f); return a.acceptance === 'REVIEW' && (a.proof || f.decision?.status === 'DECLINED'); }).length;
  if (p.status === 'COMPLETED') return { text: 'Finished. You approved this project.', button: 'View project', mine: false };
  if (toCheck) return { text: `${many(toCheck, 'change is', 'changes are')} ready for you to check`, button: 'Check changes', mine: true };
  if (p.status === 'READY_FOR_APPROVAL' && !gate.open.length) return { text: 'Ready for your final approval', button: 'Review and approve', mine: true };
  if (gate.open.length) return { text: `Your developer is working on ${many(gate.open.length, 'change', 'changes')}`, button: 'Open project', mine: false };
  if (signatureOf(p).canSign) return { text: 'The project brief is ready to read and sign', button: 'Read the brief', mine: true };
  if (!p.deployment) return { text: 'Your developer is preparing the website', button: 'Open project', mine: false };
  return { text: 'Look at the website and mark what should change', button: 'Open project', mine: true };
}
/** The client's projects. Those waiting for the client come first, finished ones last. */
export async function clientProjects(user: SessionUser) {
  const rank = (r: { mine: boolean; status: string }) => (r.status === 'COMPLETED' ? 2 : r.mine ? 0 : 1);
  return (await projectsOf(user)).map((p) => {
    const { total, accepted } = approvalGate(p);
    return { id: p.id, title: p.title, category: p.category, status: p.status, developerName: p.developerName, updatedAt: p.updatedAt, total, accepted, ...clientTask(p) };
  }).sort((a, b) => rank(a) - rank(b));
}

/* ---- Website ---- */

export async function saveDeployment(id: string, user: SessionUser, input: string, origin: string) {
  assertEditable(await getProject(id, user, 'DEVELOPER'));
  const typed = input.trim(), url = parsePublicUrl(/^[a-z][a-z\d+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`);
  if (url.origin === origin) throw new AppError('Enter the address of the client’s website, not of this app.');
  let found = await inspectSite(url.href, origin);
  // "https://site.vercel.app/home" may not exist while the website itself does: open its first page.
  if (found.gone && url.pathname !== '/') {
    const first = await inspectSite(url.origin, origin);
    if (first.embedStatus !== 'UNKNOWN') found = first;
  }
  if (found.gone) throw new AppError('Nothing was found at this address. Check that the website is deployed and the address is right.');
  // Browsers do not show an http page inside an https app.
  if (origin.startsWith('https:') && found.url.startsWith('http:')) {
    const secure = await inspectSite(found.url.replace(/^http:/, 'https:'), origin);
    found = secure.embedStatus !== 'UNKNOWN' ? secure : { ...found, embedStatus: 'BLOCKED' };
  }
  const { embedStatus, pages, url: finalUrl } = found;
  await updateProjectDoc(id, user, (p) => {
    assertEditable(p);
    p.deployment = { url: finalUrl, embedStatus, pages, scriptDetected: false };
    if (p.status === 'PLANNING') p.status = 'IN_REVIEW';
  });
}
export const reportBlocked = (id: string, user: SessionUser) =>
  updateProjectDoc(id, user, (p) => { if (p.deployment) p.deployment.embedStatus = 'BLOCKED'; }, true);
export async function recheckSite(id: string, user: SessionUser, origin: string) {
  const d = site(await getProject(id, user), origin);
  if (!d) return;
  const own = new URL(d.url).origin === origin;
  const found = own ? { embedStatus: 'EMBEDDABLE' as const, pages: [] } : await inspectSite(d.url, origin);
  await updateProjectDoc(id, user, (p) => {
    if (p.deployment) Object.assign(p.deployment, { embedStatus: found.embedStatus }, found.pages.length ? { pages: found.pages } : {});
  }, true);
  if (found.embedStatus === 'BLOCKED') throw new AppError('The website still refuses to be shown inside this app.');
}
/** For an address typed by hand. Only a clear "not found" counts: a slow or strict website gets the benefit of the doubt. */
export async function pageExists(id: string, user: SessionUser, path: string, origin: string) {
  const d = site(await getProject(id, user), origin), url = d && pageUrl(d.url, path);
  return !!url && (new URL(url).origin === origin || !(await inspectSite(url, origin)).gone);
}
export const markScriptDetected = (id: string, user: SessionUser) =>
  updateProjectDoc(id, user, (p) => { if (p.deployment) p.deployment.scriptDetected = true; }, true);

/** The address of one page of the connected website, for taking its photo. */
export async function photoTarget(id: string, user: SessionUser, origin: string) {
  const d = site(await getProject(id, user), origin);
  if (!d) throw new NotFoundError();
  return d.url;
}

/* ---- Invitations ---- */

const inviteKey = (hash: string) => `invite:${hash}`;

/** Returns the raw token once. Only its hash is stored. A new link replaces the previous one. */
export async function createInvitation(id: string, user: SessionUser) {
  const token = newToken(), hash = hashToken(token), expiresAt = new Date(Date.now() + INVITE_DAYS * 864e5).toISOString();
  await getProject(id, user, 'DEVELOPER');
  await updateProjectDoc(id, user, (p) => {
    assertEditable(p);
    if (!p.deployment) throw new AppError('Create a prototype or save a website URL first.');
    p.invite = { hash, expiresAt };
  });
  await store().set(inviteKey(hash), id, { ttl: INVITE_DAYS * 86400 });
  return { token, expiresAt };
}
export async function revokeInvitation(id: string, user: SessionUser) {
  await getProject(id, user, 'DEVELOPER');
  await updateProjectDoc(id, user, (p) => { p.invite = null; });
}

export type InviteState = { state: 'invalid' } | { state: 'wrong-account' } | { state: 'ready'; title: string; projectId: string } | { state: 'joined'; projectId: string };
function inviteState(p: Project | null, hash: string, user: SessionUser): InviteState {
  if (!p || p.archived) return { state: 'invalid' };
  if (p.members.includes(user.id)) return { state: 'joined', projectId: p.id };
  if (p.invite?.hash !== hash || new Date(p.invite.expiresAt) < new Date()) return { state: 'invalid' };
  if (user.role !== 'CLIENT' || user.email !== p.clientEmail) return { state: 'wrong-account' };
  return { state: 'ready', title: p.title, projectId: p.id };
}
async function invited(token: string) {
  const id = await store().get(inviteKey(hashToken(token)));
  return id ? readProject(id) : null;
}
export const inspectInvitation = async (token: string, user: SessionUser) => inviteState(await invited(token), hashToken(token), user);

export async function acceptInvitation(token: string, user: SessionUser) {
  const found = await invited(token), invalid = 'This invitation is invalid or has expired.';
  if (!found) throw new AppError(invalid);
  // The state is checked again inside the atomic update, so a link works only once.
  await updateProjectDoc(found.id, null, (p) => {
    const { state } = inviteState(p, hashToken(token), user);
    if (state === 'invalid') throw new AppError(invalid);
    if (state === 'wrong-account') throw new AppError('This invitation was sent to a different client email address.');
    if (state === 'ready') {
      p.members.push(user.id);
      p.invite = null;
      if (p.status === 'PLANNING') p.status = 'IN_REVIEW';
    }
  });
  await linkProject(user.id, found.id);
  return found.id;
}

/* ---- Feedback ---- */

export async function submitFeedback(id: string, user: SessionUser, input: unknown, image: Uint8Array | null) {
  assertEditable(await getProject(id, user, 'CLIENT'));
  const d = feedbackSchema.parse(input);
  const type = image && validateImage(image);
  const imageId = image ? createId() : null;
  if (image && imageId) await store().set(imageKey(imageId), JSON.stringify({ projectId: id, type, data: Buffer.from(image).toString('base64') }));
  const drop = () => (imageId ? store().del(imageKey(imageId)) : undefined);
  try {
    const added = await updateProjectDoc(id, user, (p) => {
      assertEditable(p);
      if (p.feedback.some((f) => f.id === d.submitKey)) return null; // Double submit
      if (p.feedback.length >= 200) throw new AppError('This project has reached 200 feedback items.');
      // Scope Guard: every request is compared with the brief the client signed, before anyone works on it.
      const scope = checkScope(p, d.text, d.mark?.pagePath ?? null);
      const f: Project['feedback'][number] = { id: d.submitKey, authorId: user.id, text: d.text, mark: d.mark, site: siteOf(p), imageId, status: 'PENDING', response: '', createdAt: new Date().toISOString(), scope, decision: null, history: [] };
      log(f, user.name, 'Sent');
      if (scope) log(f, 'Align', scopeNote(scope));
      p.feedback.unshift(f);
      return { scope };
    });
    if (!added) await drop();
    return added ? added.scope : null;
  } catch (e) {
    await drop();
    throw e;
  }
}

export async function updateFeedback(id: string, feedbackId: string, user: SessionUser, input: unknown) {
  const d = feedbackUpdateSchema.parse(input);
  await getProject(id, user, 'DEVELOPER');
  return updateProjectDoc(id, user, (p) => {
    if (p.archived) assertEditable(p);
    const f = p.feedback.find((x) => x.id === feedbackId);
    if (!f) throw new NotFoundError();
    // No new request silently becomes approved work: it must be accepted first.
    if (d.status && d.status !== 'PENDING' && needsDecision(f)) {
      throw new AppError(f.decision?.status === 'DECLINED' ? 'You declined this new request, so work on it cannot start.' : 'This is a new request, not in the signed brief. Accept or decline it before starting work.');
    }
    if (d.status && d.status !== f.status && isAccepted(f)) throw new AppError('The client accepted this change. Only the client can reopen it.');
    if (d.status && d.status !== f.status) { f.status = d.status; if (d.status === 'COMPLETED') f.review = null; log(f, user.name, statusNote(d.status)); }
    if (d.response !== undefined && d.response !== f.response) { f.response = d.response; if (d.response) log(f, user.name, 'Replied'); }
    return { needsPhoto: d.status === 'COMPLETED' && !!f.mark && !acceptanceView(f).proof };
  });
}

/** Only the project's developer and its invited clients may see a photo. */
export async function getImage(imageId: string, user: SessionUser) {
  const raw = await store().get(imageKey(imageId));
  if (!raw) throw new NotFoundError();
  const i = JSON.parse(raw) as { projectId: string; type: string; data: string };
  await getProject(i.projectId, user);
  return { type: i.type, data: Buffer.from(i.data, 'base64') };
}

/* ---- Approval ---- */

async function move(id: string, user: SessionUser, from: Project['status'], to: Project['status']) {
  await getProject(id, user, 'DEVELOPER');
  await updateProjectDoc(id, user, (p) => {
    assertEditable(p);
    if (p.status !== from) throw new AppError('The project status has changed. Reload the page.');
    p.status = to;
  });
}
export const markReady = (id: string, user: SessionUser) => move(id, user, 'IN_REVIEW', 'READY_FOR_APPROVAL');
export const reopenReview = (id: string, user: SessionUser) => move(id, user, 'READY_FOR_APPROVAL', 'IN_REVIEW');

export async function approveProject(id: string, user: SessionUser) {
  await getProject(id, user, 'CLIENT');
  await updateProjectDoc(id, user, (p) => {
    if (p.status !== 'READY_FOR_APPROVAL') throw new AppError('This project is not ready for approval.');
    const { open } = approvalGate(p);
    if (open.length) throw new AppError(`Accept every marked change first. Still open: ${open.map((n) => `#${n}`).join(', ')}.`);
    p.status = 'COMPLETED';
    p.approval = { by: user.name, at: new Date().toISOString() };
    p.invite = null;
  });
}
