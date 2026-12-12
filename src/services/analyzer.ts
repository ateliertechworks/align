import { analyzeReply, analyzeRequest } from '@/lib/ai/analyze';
import type { Analysis } from '@/lib/ai/evidence';
import { buildDraft } from '@/lib/analysis/draft';
import { byPriority, priorityOf } from '@/lib/analysis/priority';
import { applyAnswers, confirmedLines, overviewOf, parseReply, unresolvedLines } from '@/lib/analysis/reply';
import { REQUEST_MAX, REQUEST_MIN } from '@/lib/config';
import { AppError, NotFoundError, STALE } from '@/lib/errors';
import { createId } from '@/lib/id';
import { key, lines, uniqueBy } from '@/lib/utils';
import { briefSchema, checklistSchema, questionsSchema, requestSchema, version } from '@/lib/validation';
import type { AnalyzerState, Question, Requirement, SessionUser } from '@/types';
import { assertEditable, getProject, isLocked, updateProjectDoc, type Project } from './repo';

function view(p: Project): AnalyzerState {
  const { title, clientName, originalRequest, replyText, replyNote, analyzed, analyzedBy, requirements, questions, draftMessage, draftAuto, brief, checklist, versions } = p;
  return {
    projectId: p.id, locked: isLocked(p), title, clientName, originalRequest, replyText, replyNote, analyzed, analyzedBy,
    requirements, questions, draftMessage, draftAuto, brief, checklist, versions,
  };
}
export const getAnalyzer = async (id: string, user: SessionUser) => view(await getProject(id, user, 'DEVELOPER'));

/** The analyzer, plus what the client currently reviews. */
export async function getWorkspace(id: string, user: SessionUser) {
  const p = await getProject(id, user, 'DEVELOPER'), own = !!p.prototype && !!p.deployment?.url.startsWith(`/p/${p.prototype.token}/`);
  return { state: view(p), site: p.deployment && { url: p.deployment.url, style: own ? p.prototype!.style : null, revision: p.prototype?.revision ?? 0 } };
}

/** Invalidates copies of the content that are open in other tabs. */
const bump = (p: Project) => { p.versions = { brief: p.versions.brief + 1, questions: p.versions.questions + 1, checklist: p.versions.checklist + 1 }; };

/** Replaces the analysis, but keeps what the developer wrote by hand. */
export function setAnalysis(p: Project, a: Analysis, by: string) {
  const base = { evidence: null, category: null, explanation: null, suggestedQuestion: null, sourceKind: null, sourceText: null };
  const reqs: Requirement[] = [
    ...a.confirmed.map((x) => ({ ...base, id: createId(), kind: 'CONFIRMED' as const, text: x.text, evidence: x.evidence, category: x.category })),
    ...a.unclear.map((x) => ({ ...base, id: createId(), kind: 'UNCLEAR' as const, text: x.text, evidence: x.evidence, explanation: x.explanation, suggestedQuestion: x.question })),
    ...a.missing.map((x) => ({ ...base, id: createId(), kind: 'MISSING' as const, text: x.text, explanation: x.explanation, suggestedQuestion: x.question })),
  ];
  const english = (question: string) => (a.english[question] ? { english: a.english[question] } : {});
  const generated = new Set(p.requirements.map((r) => key(r.text)));
  p.requirements = reqs;
  p.questions = byPriority(uniqueBy<Question>([
    ...reqs.flatMap((r) => (r.suggestedQuestion ? [{ id: createId(), question: r.suggestedQuestion, requirementId: r.id, priority: priorityOf(`${r.text} ${a.english[r.suggestedQuestion] ?? r.suggestedQuestion}`), ...english(r.suggestedQuestion) }] : [])),
    ...a.extraQuestions.slice(0, 5).map((question) => ({ id: createId(), question, requirementId: null, priority: priorityOf(a.english[question] ?? question), ...english(question) })),
  ], (q) => key(q.question))).slice(0, 100);
  const list = (s: string[]) => s.join('\n');
  /** Lines the developer wrote stay. Lines that came from the earlier analysis do not, because the request may have changed. */
  const own = (s: string, next: string[]) => list(lines(s).filter((l) => !generated.has(key(l)))) || list(next);
  p.brief = {
    overview: overviewOf(reqs), confirmed: list(confirmedLines(reqs)), pages: list(a.brief.pages), deadlines: list(a.brief.deadlines), unresolved: list(unresolvedLines(reqs)),
    deliverables: own(p.brief.deliverables, a.brief.deliverables),
    responsibilities: own(p.brief.responsibilities, a.brief.responsibilities),
    constraints: own(p.brief.constraints, a.brief.constraints),
  };
  const kept = p.checklist.filter((d) => !d.auto || d.done), have = new Set(kept.map((d) => key(d.title)));
  p.checklist = [...kept, ...confirmedLines(reqs.filter((r) => r.category !== 'Limits' && r.category !== 'Responsibilities')).filter((t) => !have.has(key(t))).map((title) => ({ id: createId(), title, done: false, auto: true }))];
  Object.assign(p, { answers: [], analyzed: true, analyzedBy: by, draftAuto: true, draftMessage: buildDraft(p.clientName, p.questions), replyText: '', replyNote: '' });
  bump(p);
}

export async function runAnalysis(id: string, user: SessionUser, request: string) {
  assertEditable(await getProject(id, user, 'DEVELOPER'));
  const text = request.trim();
  if (text.length < REQUEST_MIN) throw new AppError(`Please paste a longer client request (${REQUEST_MIN}+ characters).`);
  if (text.length > REQUEST_MAX) throw new AppError(`The request is too long (max ${REQUEST_MAX} characters).`);
  const { analysis, by } = await analyzeRequest(text);
  return updateProjectDoc(id, user, (p) => {
    assertEditable(p);
    p.originalRequest = text;
    setAnalysis(p, analysis, by);
    return view(p);
  });
}

export async function applyReply(id: string, user: SessionUser, reply: string) {
  const before = await getProject(id, user, 'DEVELOPER');
  assertEditable(before);
  if (reply.length > 20000) throw new AppError('The reply is too long.');
  const fresh = parseReply(reply);
  if (!fresh.length) throw new AppError('No answers found. Write the client’s answers after each “Answer:” first.');
  if (!before.analyzed) throw new AppError('Analyse the client request first.');
  const all = new Map(before.answers.map((a) => [key(a.question), a]));
  for (const a of fresh) all.set(key(a.question), a);
  const answers = [...all.values()];
  const ai = await analyzeReply({
    clientRequest: before.originalRequest, answers,
    openItems: before.requirements.filter((r) => r.kind !== 'CONFIRMED').map(({ id, kind, text, suggestedQuestion }) => ({ id, kind, text, question: suggestedQuestion })),
  });
  return updateProjectDoc(id, user, (p) => {
    assertEditable(p);
    if (JSON.stringify(p.versions) !== JSON.stringify(before.versions)) throw new AppError(STALE);
    const { note, ...next } = applyAnswers(p, answers, ai, createId);
    Object.assign(p, next, { answers, replyText: '', replyNote: note, draftAuto: true, draftMessage: buildDraft(p.clientName, next.questions) });
    bump(p);
    return view(p);
  });
}

/* ---- Section saves. Each has its own version so two tabs cannot silently overwrite each other. ---- */

function saveSection(id: string, user: SessionUser, section: keyof Project['versions'], current: number, write: (p: Project) => void) {
  version.parse(current);
  return updateProjectDoc(id, user, (p) => {
    if (user.role !== 'DEVELOPER') throw new NotFoundError();
    assertEditable(p);
    if (p.versions[section] !== current) throw new AppError(STALE);
    write(p);
    p.versions[section] = current + 1;
    return { version: current + 1 };
  });
}
export async function saveRequest(id: string, user: SessionUser, input: unknown) {
  const data = requestSchema.parse(input);
  await getProject(id, user, 'DEVELOPER');
  return updateProjectDoc(id, user, (p) => {
    assertEditable(p);
    Object.assign(p, data);
    return { version: 0 };
  });
}
export async function saveBrief(id: string, user: SessionUser, input: unknown, v: number) {
  const brief = briefSchema.parse(input);
  return saveSection(id, user, 'brief', v, (p) => { p.brief = brief; });
}
export async function saveChecklist(id: string, user: SessionUser, input: unknown, v: number) {
  const items = uniqueBy(checklistSchema.parse(input), (i) => i.id);
  return saveSection(id, user, 'checklist', v, (p) => {
    const old = new Map(p.checklist.map((d) => [d.id, d]));
    p.checklist = items.map((x) => ({ ...x, auto: !!old.get(x.id)?.auto && old.get(x.id)?.title === x.title }));
  });
}
export async function saveQuestions(id: string, user: SessionUser, input: unknown, v: number) {
  const { items, draftMessage, draftAuto } = questionsSchema.parse(input);
  return saveSection(id, user, 'questions', v, (p) => {
    const old = new Map(p.questions.map((q) => [q.id, q]));
    p.questions = uniqueBy(items, (i) => i.id).map((x) => {
      const was = old.get(x.id);
      // The English version belongs to the wording it was made for.
      return { ...x, requirementId: was?.requirementId ?? null, priority: was?.priority, ...(was?.english && was.question === x.question ? { english: was.english } : {}) };
    });
    Object.assign(p, { draftMessage, draftAuto });
  });
}
