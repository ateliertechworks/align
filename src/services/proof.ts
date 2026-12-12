import { AppError, NotFoundError } from '@/lib/errors';
import { createId } from '@/lib/id';
import { validateImage } from '@/lib/image';
import { store } from '@/lib/store';
import { changeDecisionSchema, proofSchema } from '@/lib/validation';
import type { Acceptance, ChangeDecision, ChangeProof, SessionUser } from '@/types';
import { assertEditable, getProject, imageKey, updateProjectDoc, type FeedbackDoc, type Project } from './repo';
import { log, needsDecision, statusNote } from './scope';

/* ---- Before and After Proof: the client accepts or reopens every marked change on its own. ---- */

/** The developer declined it as additional work. Nothing gets built, so the client answers without an updated photo. */
const isDeclined = (f: FeedbackDoc) => f.scope?.verdict === 'NEW' && f.decision?.status === 'DECLINED';

/** Where a marked change stands. null for general comments. */
export function acceptanceOf(f: FeedbackDoc): Acceptance | null {
  if (!f.mark) return null;
  if (f.review?.status === 'ACCEPTED') return 'ACCEPTED';
  if (f.status === 'COMPLETED' || isDeclined(f)) return 'REVIEW';
  return f.review?.status === 'REOPENED' ? 'REOPENED' : 'WAITING';
}
export const isAccepted = (f: FeedbackDoc) => acceptanceOf(f) === 'ACCEPTED';

/** A photo the client sent back proves nothing any more: the next round needs a new one. */
function currentProof(f: FeedbackDoc): ChangeProof | null {
  const last = f.proofs?.at(-1);
  return last && last.decision?.status !== 'REOPENED' ? last : null;
}
export const acceptanceView = (f: FeedbackDoc) => ({ acceptance: acceptanceOf(f), review: f.review ?? null, proof: currentProof(f), proofs: f.proofs ?? [] });

/** Final approval is locked while any marked change is not accepted. `open` holds their numbers. */
export function approvalGate(p: Project) {
  const marked = p.feedback.map((f, i) => ({ f, number: p.feedback.length - i })).filter((x) => x.f.mark);
  const open = marked.filter((x) => !isAccepted(x.f)).map((x) => x.number).sort((a, b) => a - b);
  return { total: marked.length, accepted: marked.length - open.length, open };
}

function find(p: Project, feedbackId: string) {
  assertEditable(p);
  const f = p.feedback.find((x) => x.id === feedbackId);
  if (!f) throw new NotFoundError();
  if (!f.mark) throw new AppError('This is a general comment. Only marked changes have photos to compare.');
  return f;
}

/** The developer finishes a marked change with a new photo of the same area. The original photo is never touched. */
export async function addProof(id: string, feedbackId: string, user: SessionUser, input: unknown, image: Uint8Array) {
  const { source } = proofSchema.parse(input);
  const check = (p: Project) => {
    const f = find(p, feedbackId);
    if (needsDecision(f)) throw new AppError('This is a new request, not in the signed brief. Accept it before finishing it.');
    if (isAccepted(f)) throw new AppError('The client already accepted this change.');
    return f;
  };
  check(await getProject(id, user, 'DEVELOPER'));
  const type = validateImage(image), imageId = createId();
  await store().set(imageKey(imageId), JSON.stringify({ projectId: id, type, data: Buffer.from(image).toString('base64') }));
  try {
    await updateProjectDoc(id, user, (p) => {
      const f = check(p), proofs = (f.proofs ??= []);
      if (f.status !== 'COMPLETED') { f.status = 'COMPLETED'; log(f, user.name, statusNote('COMPLETED')); }
      f.review = null;
      proofs.push({ round: proofs.length + 1, imageId, source, by: user.name, at: new Date().toISOString(), decision: null });
      log(f, user.name, `Updated photo ${proofs.length} added (${source === 'CAPTURE' ? 'taken from the website' : 'uploaded'})`);
    });
  } catch (e) {
    await store().del(imageKey(imageId));
    throw e;
  }
}

/** The client accepts one change, or sends it back. Possible until the whole project is approved. */
export async function decideChange(id: string, feedbackId: string, user: SessionUser, input: unknown) {
  const d = changeDecisionSchema.parse(input);
  await getProject(id, user, 'CLIENT');
  await updateProjectDoc(id, user, (p) => {
    const f = find(p, feedbackId), at = acceptanceOf(f), proof = currentProof(f), declined = isDeclined(f);
    if (d.round !== (f.proofs?.length ?? 0)) throw new AppError('Your developer added a new photo in the meantime. Please look at it first.');
    if (at !== 'REVIEW' && at !== 'ACCEPTED') throw new AppError('Your developer has not finished this change yet.');
    const decision: ChangeDecision = { status: d.status, note: d.note, by: user.name, at: new Date().toISOString() };
    if (d.status === 'ACCEPTED') {
      if (at === 'ACCEPTED') throw new AppError('You already accepted this change.');
      if (!proof && !declined) throw new AppError('Your developer has not added a photo of the result yet. You can accept the change after seeing it.');
      log(f, user.name, declined ? 'Accepted that this is left out' : 'Accepted');
    } else {
      // A declined request goes back for a new decision, finished work for further correction.
      if (declined) f.decision = null;
      else f.status = 'IN_PROGRESS';
      log(f, user.name, `Reopened${d.note ? `: ${d.note}` : ''}`);
    }
    f.review = decision;
    if (proof && !declined) proof.decision = decision;
  });
}
