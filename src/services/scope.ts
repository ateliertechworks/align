import { FEEDBACK_LABEL, SCOPE_LABEL } from '@/lib/config';
import { AppError, NotFoundError } from '@/lib/errors';
import { classifyRequest, hasAgreedLines, sameBrief } from '@/lib/scope/match';
import { decisionSchema, signBriefSchema } from '@/lib/validation';
import type { FeedbackStatus, ScopeCheck, SessionUser, SignedBrief } from '@/types';
import { assertEditable, getProject, updateProjectDoc, type FeedbackDoc, type Project } from './repo';

/* ---- Scope Guard: the signed brief is the baseline every change request is compared with. ---- */

/** The brief the client signed last, or null. */
export const baselineOf = (p: Project): SignedBrief | null => p.signedBriefs?.at(-1) ?? null;

/** What both sides see about the signature. `changed`: the working brief differs from what was signed, so it needs a new signature. */
export function signatureOf(p: Project) {
  const b = baselineOf(p);
  return {
    signed: b && { version: b.version, signedBy: b.signedBy, signedAt: b.signedAt, brief: b.brief },
    changed: !!b && !sameBrief(b.brief, p.brief),
    canSign: p.analyzed && hasAgreedLines(p.brief) && (!b || !sameBrief(b.brief, p.brief)),
    briefVersion: p.versions.brief,
  };
}

/** Compares a new request with the baseline. null when nothing was signed yet: there is nothing to compare with. */
export function checkScope(p: Project, text: string, pagePath: string | null): ScopeCheck | null {
  const b = baselineOf(p);
  return b && { ...classifyRequest(text, pagePath, b.brief), signedVersion: b.version };
}

/** A new request that was not accepted: the developer may not start on it. */
export const needsDecision = (f: Pick<FeedbackDoc, 'scope' | 'decision'>) => f.scope?.verdict === 'NEW' && f.decision?.status !== 'ACCEPTED';

export const log = (f: FeedbackDoc, by: string, text: string) => { (f.history ??= []).push({ at: new Date().toISOString(), by, text }); };
export const scopeNote = (s: ScopeCheck) => `Checked against signed brief v${s.signedVersion}: ${SCOPE_LABEL[s.verdict]}${s.line ? ` (“${s.line}”)` : ''}`;
export const statusNote = (s: FeedbackStatus) => `Status: ${FEEDBACK_LABEL[s]}`;

/**
 * The client signs the brief they are looking at. `briefVersion` is the version they saw: if the developer changed the brief
 * in the meantime, nothing is signed. The signed copy is stored apart from the working brief and is never edited.
 */
export async function signBrief(id: string, user: SessionUser, input: unknown) {
  const { briefVersion } = signBriefSchema.parse(input);
  assertEditable(await getProject(id, user, 'CLIENT'));
  return updateProjectDoc(id, user, (p) => {
    assertEditable(p);
    if (p.versions.brief !== briefVersion) throw new AppError('Your developer changed the brief while you were reading it. Reload the page and check it again before signing.');
    if (!p.analyzed || !hasAgreedLines(p.brief)) throw new AppError('The brief has nothing to sign yet.');
    const last = baselineOf(p);
    if (last && sameBrief(last.brief, p.brief)) throw new AppError(`You already signed this brief (version ${last.version}).`);
    const signed: SignedBrief = {
      version: (last?.version ?? 0) + 1, brief: structuredClone(p.brief), briefVersion, signedBy: user.name, signedById: user.id, signedAt: new Date().toISOString(),
    };
    (p.signedBriefs ??= []).push(signed);
    return { version: signed.version };
  });
}

/** The developer accepts or declines a new request, with a reason the client sees, before any work on it starts. */
export async function decideRequest(id: string, feedbackId: string, user: SessionUser, input: unknown) {
  const d = decisionSchema.parse(input);
  if (d.status === 'DECLINED' && !d.reason) throw new AppError('Tell the client why you decline this request.', { reason: 'Enter a reason.' });
  await getProject(id, user, 'DEVELOPER');
  await updateProjectDoc(id, user, (p) => {
    assertEditable(p);
    const f = p.feedback.find((x) => x.id === feedbackId);
    if (!f) throw new NotFoundError();
    if (f.scope?.verdict !== 'NEW') throw new AppError('This request is covered by the signed brief and needs no decision.');
    if (f.status !== 'PENDING') throw new AppError('Work on this request has already started. Set it back to Pending to change the decision.');
    f.decision = { status: d.status, reason: d.reason, by: user.name, at: new Date().toISOString() };
    f.review = null; // What the client said about the earlier decision no longer counts.
    log(f, user.name, `${d.status === 'ACCEPTED' ? 'Accepted' : 'Declined'} as additional work${d.reason ? `: ${d.reason}` : ''}`);
  });
}
