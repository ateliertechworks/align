import { AppError } from '@/lib/errors';
import { buildDraft } from '@/lib/analysis/draft';
import { createId } from '@/lib/id';
import { projectSchema, type ProjectInput } from '@/lib/validation';
import { BRIEF_KEYS, type Brief, type SessionUser } from '@/types';
import { getProject, insertProject, projectsOf, updateProjectDoc, type Project } from './repo';

export const emptyBrief = () => Object.fromEntries(BRIEF_KEYS.map((k) => [k, ''])) as Brief;

/** How far a project is on the way from request to approval. */
export const stepsOf = (p: Project) => ({
  request: p.analyzed, questions: p.analyzed && (p.answers.length > 0 || p.questions.length === 0), prototype: !!p.deployment, review: p.members.length > 0, approved: !!p.approval,
});
export type ProjectSteps = ReturnType<typeof stepsOf>;
export const STEP_KEYS = ['request', 'questions', 'prototype', 'review', 'approved'] as const;
/** The first step that is not done yet. 5 when everything is. */
export const currentStep = (s: ProjectSteps) => { const i = STEP_KEYS.findIndex((k) => !s[k]); return i < 0 ? STEP_KEYS.length : i; };
/** How much of what the client has to say is settled. */
export const clarityOf = (p: Pick<Project, 'requirements'>) => ({ settled: p.requirements.filter((r) => r.kind === 'CONFIRMED').length, total: p.requirements.length });

export function toRow(p: Project) {
  const { id, title, category, description, status, archived, createdAt, updatedAt, clientName, clientEmail, clientContact, approval } = p;
  return { id, title, category, description, status, archived, createdAt, updatedAt, clientName, clientEmail, clientContact, approval, steps: stepsOf(p), clarity: clarityOf(p), openChanges: p.feedback.filter((f) => f.status !== 'COMPLETED').length };
}
export type ProjectRow = ReturnType<typeof toRow>;

interface Filter { q?: string; status?: string; client?: string; step?: string }
export const listProjects = async (user: SessionUser, f: Filter = {}) => filterProjects(await projectsOf(user), f);
export function filterProjects(all: Project[], f: Filter) {
  const q = f.q?.trim().toLowerCase() ?? '';
  return all.filter((p) => (!f.step || (p.status !== 'COMPLETED' && STEP_KEYS[currentStep(stepsOf(p))] === f.step)) &&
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
  const day = (offset: number) => new Date(Date.now() - offset * 86_400_000).toISOString().slice(0, 10);
  const changes = all.flatMap((p) => p.feedback.map((f) => f.createdAt.slice(0, 10)));
  const working = all.filter((p) => p.status !== 'COMPLETED'), rows = working.map(toRow);
  return {
    clients: new Set(all.map((p) => p.clientEmail)).size, openQuestions: working.reduce((sum, p) => sum + p.questions.length, 0),
    path: STEP_KEYS.map((k, i) => ({ key: k, count: rows.filter((r) => currentStep(r.steps) === i).length })),
    clarity: rows.filter((r) => r.clarity.total > 0).slice(0, 6),
    days: Array.from({ length: 14 }, (_, i) => { const date = day(13 - i); return { date, count: changes.filter((c) => c === date).length }; }),
    stats: { total: all.length, active: all.length - n('COMPLETED'), awaiting: n('IN_REVIEW'), completed: n('COMPLETED') },
    recent: all.slice(0, 4).map(toRow), pending: pendingOf(all),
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
    email, name: l[0]!.clientName, total: l.length, completed: l.filter((p) => p.status === 'COMPLETED').length,
    active: l.filter((p) => !p.archived && p.status !== 'COMPLETED').length, allArchived: l.every((p) => p.archived), lastActivity: l[0]!.updatedAt,
  })).sort((a, b) => a.name.localeCompare(b.name));
}
