import { AppError } from '@/lib/errors';
import { buildDraft } from '@/lib/analysis/draft';
import { createId } from '@/lib/id';
import { projectSchema, type ProjectInput } from '@/lib/validation';
import { BRIEF_KEYS, type Brief, type SessionUser } from '@/types';
import { getProject, insertProject, projectsOf, updateProjectDoc, type Project } from './repo';

export const emptyBrief = () => Object.fromEntries(BRIEF_KEYS.map((k) => [k, ''])) as Brief;

export function toRow(p: Project) {
  const { id, title, category, description, status, archived, createdAt, updatedAt, clientName, clientEmail, clientContact, approval } = p;
  return { id, title, category, description, status, archived, createdAt, updatedAt, clientName, clientEmail, clientContact, approval };
}
export type ProjectRow = ReturnType<typeof toRow>;

export async function listProjects(user: SessionUser, f: { q?: string; status?: string; client?: string } = {}) {
  const q = f.q?.trim().toLowerCase() ?? '';
  return (await projectsOf(user)).filter((p) =>
    (f.status === 'ARCHIVED' ? p.archived : !p.archived && (!f.status || p.status === f.status)) &&
    (!f.client || p.clientEmail === f.client) && `${p.title}\n${p.clientName}`.toLowerCase().includes(q));
}

export const projectRow = async (id: string, user: SessionUser) => toRow(await getProject(id, user, 'DEVELOPER'));

export async function createProject(user: SessionUser, input: unknown) {
  const d = projectSchema.parse(input), now = new Date().toISOString();
  const p = newProject(user, d, now);
  await insertProject(p);
  return p;
}

export function newProject(user: SessionUser, d: ProjectInput, now: string, id = createId()): Project {
  return {
    ...d, id, developerId: user.id, developerName: user.name, status: 'PLANNING', archived: false, createdAt: now, updatedAt: now,
    originalRequest: '', replyText: '', replyNote: '', analyzed: false, analyzedBy: '', requirements: [], questions: [], answers: [],
    draftMessage: '', draftAuto: true, brief: emptyBrief(), checklist: [], versions: { brief: 0, questions: 0, checklist: 0 },
    deployment: null, invite: null, members: [], feedback: [], approval: null,
  };
}

export async function updateProject(id: string, user: SessionUser, input: unknown) {
  const d = projectSchema.parse(input);
  await getProject(id, user, 'DEVELOPER');
  await updateProjectDoc(id, user, (p) => {
    if (d.clientEmail !== p.clientEmail) {
      if (p.status === 'COMPLETED') throw new AppError('The client of a completed project cannot be changed.');
      // A different client takes over: the previous one must lose access.
      p.members = [];
      p.invite = null;
    }
    Object.assign(p, d, { developerName: user.name });
    if (p.draftAuto) p.draftMessage = buildDraft(p.clientName, p.questions);
  });
}

export async function setArchived(id: string, user: SessionUser, archived: boolean) {
  await getProject(id, user, 'DEVELOPER');
  await updateProjectDoc(id, user, (p) => { p.archived = archived; });
}

/** Everything the dashboard shows comes from one read. */
export async function dashboard(user: SessionUser) {
  const all = (await projectsOf(user)).filter((p) => !p.archived);
  const n = (s: Project['status']) => all.filter((p) => p.status === s).length;
  return {
    stats: { total: all.length, active: all.length - n('COMPLETED'), awaiting: n('IN_REVIEW'), completed: n('COMPLETED') },
    recent: all.slice(0, 6).map(toRow), pending: pendingOf(all),
  };
}
export function pendingOf(all: Project[]) {
  return all.filter((p) => !p.archived)
    .flatMap((p) => p.feedback.filter((f) => f.status !== 'COMPLETED').map((f) => ({ ...f, projectId: p.id, title: p.title, clientName: p.clientName })))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listClients(user: SessionUser) {
  const map = new Map<string, Project[]>();
  for (const p of await projectsOf(user)) map.set(p.clientEmail, [...(map.get(p.clientEmail) ?? []), p]);
  // projectsOf is newest first, so l[0] has the latest name and activity.
  return [...map].map(([email, l]) => ({
    email, name: l[0]!.clientName, total: l.length, completed: l.filter((p) => p.status === 'COMPLETED').length, lastActivity: l[0]!.updatedAt,
  })).sort((a, b) => a.name.localeCompare(b.name));
}
