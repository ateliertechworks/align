'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { action } from '@/lib/action';
import { actionUser } from '@/lib/auth/session';
import { MAX_IMAGE_BYTES } from '@/lib/config';
import { AppError } from '@/lib/errors';
import { rateLimit } from '@/lib/rate-limit';
import { appOrigin } from '@/lib/url/origin';
import * as proof from '@/services/proof';
import { createPrototype } from '@/services/prototype';
import * as review from '@/services/review';
import * as scope from '@/services/scope';
import type { SessionUser } from '@/types';

async function run<T>(role: SessionUser['role'] | undefined, fn: (user: SessionUser) => Promise<T>, message?: string) {
  return action(async () => {
    const result = await fn(await actionUser(role));
    revalidatePath('/', 'layout');
    return result;
  }, message);
}

export const saveUrlAction = async (id: string, url: string) =>
  run('DEVELOPER', async (u) => {
    await rateLimit(`embed:${u.id}`, 60, 3600);
    await review.saveDeployment(id, u, String(url), await appOrigin());
  }, 'Website URL saved');
export const prototypeAction = async (id: string, style: string) => run('DEVELOPER', (u) => createPrototype(id, u, style), 'Prototype ready');
export const reportBlockedAction = async (id: string) => run(undefined, (u) => review.reportBlocked(id, u));
export const recheckSiteAction = async (id: string) =>
  run(undefined, async (u) => {
    await rateLimit(`embed:${u.id}`, 60, 3600);
    await review.recheckSite(id, u, await appOrigin());
  });
export const pageExistsAction = async (id: string, path: string) =>
  action(async () => {
    const u = await actionUser();
    await rateLimit(`page:${u.id}`, 120, 3600);
    return review.pageExists(id, u, String(path), await appOrigin());
  });
export const scriptDetectedAction = async (id: string) => action(async () => review.markScriptDetected(id, await actionUser()));
export const inviteAction = async (id: string) =>
  run('DEVELOPER', async (u) => {
    const { token, expiresAt } = await review.createInvitation(id, u);
    return { link: `${await appOrigin()}/invite/${token}`, expiresAt };
  }, 'Invitation link created');
export const revokeInviteAction = async (id: string) => run('DEVELOPER', (u) => review.revokeInvitation(id, u), 'Invitation link revoked');
export const acceptInviteAction = async (token: string) =>
  action(async () => redirect(`/client/projects/${await review.acceptInvitation(String(token), await actionUser())}`));
export const markReadyAction = async (id: string) => run('DEVELOPER', (u) => review.markReady(id, u), 'Ready for client approval');
export const reopenAction = async (id: string) => run('DEVELOPER', (u) => review.reopenReview(id, u), 'Review reopened');
export const approveAction = async (id: string) => run('CLIENT', (u) => review.approveProject(id, u), 'Project approved');

export const sendFeedbackAction = async (id: string, form: FormData) => {
  const r = await run('CLIENT', async (u) => {
    await rateLimit(`feedback:${u.id}`, 120, 3600);
    let input: unknown;
    try {
      input = JSON.parse(String(form.get('data')));
    } catch {
      throw new AppError('Invalid request.');
    }
    const file = form.get('image');
    if (file instanceof Blob && file.size > MAX_IMAGE_BYTES) throw new AppError('The picture is too large (max 1 MB).');
    return review.submitFeedback(id, u, input, file instanceof Blob ? new Uint8Array(await file.arrayBuffer()) : null);
  }, 'Feedback sent');
  // Scope Guard: the client learns at once whether the request is part of what they signed.
  if (r.ok && r.data?.verdict === 'NEW') r.message = 'Feedback sent. It is a new request, not in the signed brief: your developer will accept or decline it first.';
  else if (r.ok && r.data?.verdict === 'IN_BRIEF') r.message = 'Feedback sent. It is covered by the signed brief.';
  return r;
};
export const updateFeedbackAction = async (projectId: string, id: string, input: { status?: string; response?: string }) => {
  const r = await run('DEVELOPER', (u) => review.updateFeedback(projectId, id, u, input), input.response === undefined ? 'Status updated' : 'Response sent');
  if (r.ok && r.data.needsPhoto) r.message = 'Status updated. Add a photo of the result, so that your client can accept the change.';
  return r;
};

/** The updated photo of a finished change. */
export const addProofAction = async (projectId: string, id: string, form: FormData) =>
  run('DEVELOPER', async (u) => {
    await rateLimit(`proof:${u.id}`, 120, 3600);
    const file = form.get('image');
    if (!(file instanceof Blob)) throw new AppError('Choose a photo first.');
    if (file.size > MAX_IMAGE_BYTES) throw new AppError('The picture is too large (max 1 MB).');
    await proof.addProof(projectId, id, u, { source: form.get('source') }, new Uint8Array(await file.arrayBuffer()));
  }, 'Photo added. Your client can now review this change.');
export const decideChangeAction = async (projectId: string, id: string, input: { status: string; note: string; round: number }) =>
  run('CLIENT', (u) => proof.decideChange(projectId, id, u, input), input.status === 'ACCEPTED' ? 'Change accepted' : 'Change reopened');

export const signBriefAction = async (id: string, briefVersion: number) =>
  run('CLIENT', (u) => scope.signBrief(id, u, { briefVersion }), 'Brief signed');
export const decideRequestAction = async (projectId: string, id: string, input: { status: string; reason: string }) =>
  run('DEVELOPER', (u) => scope.decideRequest(projectId, id, u, input), input.status === 'ACCEPTED' ? 'Request accepted' : 'Request declined');
