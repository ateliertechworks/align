import { AppError, NotFoundError } from '@/lib/errors';
import type { Prototype } from '@/lib/prototype/spec';
import { store } from '@/lib/store';
import type { AnalyzerState, ChangeDecision, ChangeProof, EmbedStatus, FeedbackStatus, HistoryEntry, Mark, ProjectStatus, ScopeCheck, ScopeDecision, SessionUser, SignedBrief, SitePage } from '@/types';

export interface FeedbackDoc {
  id: string; authorId: string; text: string; status: FeedbackStatus; createdAt: string; mark: Mark | null; imageId: string | null; response: string;
  /** The website it was marked on; null for this app's own pages. Not set on older changes. */
  site?: string | null;
  /** Scope Guard. Missing on changes sent before a brief was signed. */
  scope?: ScopeCheck | null;
  decision?: ScopeDecision | null;
  history?: HistoryEntry[];
  /** Before and After Proof. Missing on changes nobody finished yet. */
  proofs?: ChangeProof[];
  review?: ChangeDecision | null;
}
/** One project is one JSON document. Photos are stored separately. */
export interface Project extends Omit<AnalyzerState, 'projectId' | 'locked'> {
  id: string; developerId: string; developerName: string;
  title: string; category: string; description: string;
  clientEmail: string; clientContact: string;
  status: ProjectStatus; archived: boolean; createdAt: string; updatedAt: string;
  answers: { question: string; answer: string }[];
  deployment: { url: string; embedStatus: EmbedStatus; scriptDetected: boolean; pages: SitePage[] } | null;
  /** Missing on projects saved before prototypes existed. */
  prototype?: Prototype | null;
  invite: { hash: string; expiresAt: string } | null;
  /** Ids of the clients who joined. */
  members: string[];
  feedback: FeedbackDoc[];
  approval: { by: string; at: string } | null;
  /** Every brief the client signed, oldest first. The last one is the baseline. Missing on older projects. */
  signedBriefs?: SignedBrief[];
}

const projectKey = (id: string) => `project:${id}`;
const indexKey = (userId: string) => `projects:${userId}`;
export const linkProject = (userId: string, id: string) => store().sadd(indexKey(userId), id);
export const prototypeKey = (token: string) => `prototype:${token}`;
export const imageKey = (id: string) => `image:${id}`;
/** Every photo of a project: the originals and all updated ones. */
export const photosOf = (list: FeedbackDoc[]) => list.flatMap((f) => [...(f.imageId ? [f.imageId] : []), ...(f.proofs ?? []).map((x) => x.imageId)]);

/** Every project access goes through this check. "Not yours" looks the same as "does not exist". */
function canOpen(p: Project, user: SessionUser) {
  return user.role === 'DEVELOPER' ? p.developerId === user.id : !p.archived && p.members.includes(user.id);
}
export const isLocked = (p: Project) => p.archived || p.status === 'COMPLETED';
export function assertEditable(p: Project) {
  if (p.archived) throw new AppError('This project is archived. Restore it to make changes.');
  if (p.status === 'COMPLETED') throw new AppError('This project is completed and can no longer be changed.');
}

/** No permission check. Only for invitations and the demo seed. */
export async function readProject(id: string): Promise<Project | null> {
  const raw = await store().get(projectKey(id));
  return raw ? (JSON.parse(raw) as Project) : null;
}
export async function getProject(id: string, user: SessionUser, role?: SessionUser['role']): Promise<Project> {
  const p = !role || user.role === role ? await readProject(id) : null;
  if (!p || !canOpen(p, user)) throw new NotFoundError();
  return p;
}

/**
 * Reads, changes and writes a project atomically. `change` may run again if someone else saved at the same time,
 * so it must not have side effects. Pass user = null only after an own check inside `change`.
 */
export async function updateProjectDoc<T>(id: string, user: SessionUser | null, change: (p: Project) => T, quiet = false): Promise<T> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const raw = await store().get(projectKey(id));
    const p = raw ? (JSON.parse(raw) as Project) : null;
    if (!raw || !p || (user && !canOpen(p, user))) throw new NotFoundError();
    const result = change(p);
    if (!quiet) p.updatedAt = new Date().toISOString();
    if (await store().swap(projectKey(id), raw, JSON.stringify(p))) return result;
    await new Promise((r) => setTimeout(r, 20 + Math.random() * 80 * (attempt + 1)));
  }
  throw new AppError('The project is busy. Please try again.');
}

export async function insertProject(p: Project) {
  await store().set(projectKey(p.id), JSON.stringify(p));
  await Promise.all([p.developerId, ...p.members].map((u) => linkProject(u, p.id)));
}

/** Newest activity first. */
export async function projectsOf(user: SessionUser): Promise<Project[]> {
  const raw = await store().mget((await store().smembers(indexKey(user.id))).map(projectKey));
  return raw.flatMap((r) => (r ? [JSON.parse(r) as Project] : [])).filter((p) => canOpen(p, user))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function deleteProject(p: Project) {
  await Promise.all([p.developerId, ...p.members].map((u) => store().srem(indexKey(u), p.id)));
  await store().del(projectKey(p.id), ...(p.prototype ? [prototypeKey(p.prototype.token)] : []), ...photosOf(p.feedback).map(imageKey));
}
