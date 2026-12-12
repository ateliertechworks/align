import { beforeAll, describe, expect, it } from 'vitest';
import { store } from '@/lib/store';
import * as analyzer from '@/services/analyzer';
import * as projects from '@/services/projects';
import { addProof, decideChange } from '@/services/proof';
import { getProject, imageKey, updateProjectDoc } from '@/services/repo';
import * as review from '@/services/review';
import * as scope from '@/services/scope';
import { signUp } from '@/services/users';
import type { SessionUser } from '@/types';

/** Before and After Proof: photos of finished changes, the client's answer to each one, and the lock on final approval. */
const APP = 'https://app.com';
const jpeg = (...tail: number[]) => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...tail]);
const BEFORE = jpeg(1), FIRST = jpeg(2), SECOND = jpeg(3), THIRD = jpeg(4);
const person = (name: string, role: SessionUser['role']) => signUp({ name, email: `${name}@proof.dev`, password: 'password1', role }) as Promise<SessionUser>;
const mark = { shape: 'BOX', left: 100, top: 900, width: 200, height: 80, device: 'MOBILE', viewW: 390, pageH: 3000, pagePath: '/menu' };
let dev: SessionUser, stranger: SessionUser, client: SessionUser, guest: SessionUser, id: string;

const send = (key: string, marked = true) => review.submitFeedback(id, client, { submitKey: key, text: `Change ${key}`, mark: marked ? mark : null }, marked ? BEFORE : null);
const asClient = async (key: string) => (await review.clientProject(id, client, APP)).feedback.find((f) => f.id === key)!;
const asDev = async (key: string) => (await review.developerReview(id, dev, APP)).feedback.find((f) => f.id === key)!;
const gate = async () => (await review.clientProject(id, client, APP)).gate;
const photo = async (imageId: string, user = client) => new Uint8Array((await review.getImage(imageId, user)).data);
const accept = (key: string, round: number) => decideChange(id, key, client, { status: 'ACCEPTED', round });
const reopen = (key: string, round: number, note = '') => decideChange(id, key, client, { status: 'REOPENED', round, note });

async function newProject() {
  const made = await projects.createProject(dev, { title: 'Proof', category: 'Website', clientName: 'Pia', clientEmail: client.email });
  await updateProjectDoc(made.id, null, (p) => { p.deployment = { url: 'https://example.com/', embedStatus: 'EMBEDDABLE', scriptDetected: false, pages: [{ path: '/', label: 'Home' }] }; });
  await review.acceptInvitation((await review.createInvitation(made.id, dev)).token, client);
  return made.id;
}

beforeAll(async () => {
  dev = await person('paul', 'DEVELOPER');
  stranger = await person('petra', 'DEVELOPER');
  client = await person('pia', 'CLIENT');
  guest = await person('gus', 'CLIENT');
  id = await newProject();
  for (const key of ['change-one', 'change-two']) await send(key);
  await send('general-note', false);
}, 60_000);

describe('photo comparison', () => {
  it('starts with the original photo, its page and its area', async () => {
    expect(await asClient('change-one')).toMatchObject({ number: 1, mark, acceptance: 'WAITING', proof: null, proofs: [], review: null });
    expect(await photo((await asClient('change-one')).imageId!)).toEqual(BEFORE);
    expect(await gate()).toEqual({ total: 2, accepted: 0, open: [1, 2] });
  });
  it('finishes a change with a new photo and keeps the original', async () => {
    await addProof(id, 'change-one', dev, { source: 'CAPTURE' }, FIRST);
    const f = await asClient('change-one');
    expect(f).toMatchObject({ status: 'COMPLETED', mark, acceptance: 'REVIEW', proof: { round: 1, source: 'CAPTURE', by: 'paul', decision: null } });
    expect(await photo(f.imageId!)).toEqual(BEFORE);
    expect(await photo(f.proof!.imageId)).toEqual(FIRST);
    expect(await photo(f.proof!.imageId, dev)).toEqual(FIRST);
    // The other change is not touched.
    expect(await asClient('change-two')).toMatchObject({ status: 'PENDING', acceptance: 'WAITING', proof: null });
  });
  it('accepts real pictures only, from the developer only, for marked changes only', async () => {
    const add = (who: SessionUser, key = 'change-two', image = FIRST, source = 'UPLOAD') => addProof(id, key, who, { source }, image);
    await expect(add(dev, 'change-two', new TextEncoder().encode('<svg onload=alert(1)>'))).rejects.toThrow('JPEG');
    await expect(add(dev, 'change-two', new Uint8Array(1024 * 1024 + 1))).rejects.toThrow('too large');
    await expect(add(dev, 'change-two', FIRST, 'MAGIC')).rejects.toThrow();
    for (const who of [client, guest, stranger]) await expect(add(who)).rejects.toThrow('Not found');
    await expect(add(dev, 'nope')).rejects.toThrow('Not found');
    await expect(add(dev, 'general-note')).rejects.toThrow('general comment');
    expect((await asDev('change-two')).proofs).toEqual([]);
  });
  it('shows the photos to nobody outside the project', async () => {
    const { proof } = await asClient('change-one');
    for (const who of [stranger, guest]) await expect(review.getImage(proof!.imageId, who)).rejects.toThrow('Not found');
  });
});

describe('accept and reopen', () => {
  it('lets only the client decide, and only about finished work', async () => {
    for (const who of [dev, guest, stranger]) await expect(decideChange(id, 'change-one', who, { status: 'ACCEPTED', round: 1 })).rejects.toThrow('Not found');
    await expect(accept('change-two', 0)).rejects.toThrow('not finished');
    await expect(reopen('change-two', 0)).rejects.toThrow('not finished');
    await expect(accept('general-note', 0)).rejects.toThrow('general comment');
    await expect(decideChange(id, 'change-one', client, { status: 'MAYBE', round: 1 })).rejects.toThrow();
  });
  it('reopens with a note, sends the work back and needs a new photo', async () => {
    await reopen('change-one', 1, 'Still too small');
    const f = await asDev('change-one');
    expect(f).toMatchObject({ status: 'IN_PROGRESS', acceptance: 'REOPENED', review: { status: 'REOPENED', note: 'Still too small', by: 'pia' }, proof: null });
    expect(f.proofs).toHaveLength(1);
    expect(projects.pendingOf([await getProject(id, dev)]).map((x) => x.id)).toContain('change-one');
    await expect(accept('change-one', 1)).rejects.toThrow('not finished');
    // Completed without a new photo: the client is asked again, but there is nothing to accept yet.
    expect(await review.updateFeedback(id, 'change-one', dev, { status: 'COMPLETED' })).toEqual({ needsPhoto: true });
    expect(await asClient('change-one')).toMatchObject({ acceptance: 'REVIEW', review: null, proof: null });
    await expect(accept('change-one', 1)).rejects.toThrow('photo of the result');
  });
  it('does not accept a photo the client has not seen', async () => {
    await addProof(id, 'change-one', dev, { source: 'UPLOAD' }, SECOND);
    await addProof(id, 'change-one', dev, { source: 'UPLOAD' }, THIRD);
    await expect(accept('change-one', 2)).rejects.toThrow('new photo in the meantime');
    const both = await Promise.allSettled([accept('change-one', 3), accept('change-one', 3)]);
    expect(both.filter((x) => x.status === 'fulfilled')).toHaveLength(1);
    expect(await asClient('change-one')).toMatchObject({ acceptance: 'ACCEPTED', status: 'COMPLETED', review: { status: 'ACCEPTED', by: 'pia' }, proof: { round: 3 } });
    expect(await gate()).toEqual({ total: 2, accepted: 1, open: [2] });
  });
  it('keeps every photo and every decision', async () => {
    const f = await asDev('change-one');
    expect(await Promise.all([f.imageId!, ...f.proofs.map((x) => x.imageId)].map((x) => photo(x)))).toEqual([BEFORE, FIRST, SECOND, THIRD]);
    expect(f.proofs.map((x) => x.decision?.status ?? null)).toEqual(['REOPENED', null, 'ACCEPTED']);
    expect(f.history.map((h) => h.text)).toEqual([
      'Sent', 'Status: Completed', 'Updated photo 1 added (taken from the website)', 'Reopened: Still too small',
      'Status: Completed', 'Updated photo 2 added (uploaded)', 'Updated photo 3 added (uploaded)', 'Accepted',
    ]);
  });
  it('does not let the developer change an accepted change', async () => {
    await expect(review.updateFeedback(id, 'change-one', dev, { status: 'PENDING' })).rejects.toThrow('Only the client can reopen');
    await expect(addProof(id, 'change-one', dev, { source: 'UPLOAD' }, FIRST)).rejects.toThrow('already accepted');
    await review.updateFeedback(id, 'change-one', dev, { response: 'Thank you' });
    expect((await asClient('change-one')).acceptance).toBe('ACCEPTED');
  });
});

describe('final approval', () => {
  it('stays locked while one change is pending, finished but not accepted, or reopened', async () => {
    await review.markReady(id, dev);
    const locked = () => expect(review.approveProject(id, client)).rejects.toThrow('Still open: #2.');
    await locked();
    await addProof(id, 'change-two', dev, { source: 'CAPTURE' }, FIRST);
    await locked();
    await reopen('change-two', 1);
    await locked();
    await addProof(id, 'change-two', dev, { source: 'CAPTURE' }, SECOND);
    await accept('change-two', 2);
    expect(await gate()).toEqual({ total: 2, accepted: 2, open: [] });
    // An accepted change can be reopened until the project is approved, and locks it again.
    await reopen('change-two', 2, 'One more thing');
    await locked();
    await addProof(id, 'change-two', dev, { source: 'CAPTURE' }, THIRD);
    await accept('change-two', 3);
    // A change sent at the last moment counts too.
    await send('change-late');
    await expect(review.approveProject(id, client)).rejects.toThrow('Still open: #4.');
    await addProof(id, 'change-late', dev, { source: 'CAPTURE' }, FIRST);
    await accept('change-late', 1);
  });
  it('unlocks when every marked change is accepted; general comments do not count', async () => {
    expect((await asClient('general-note')).acceptance).toBeNull();
    await review.approveProject(id, client);
    expect((await getProject(id, dev)).status).toBe('COMPLETED');
    await expect(reopen('change-one', 3)).rejects.toThrow('completed');
    await expect(addProof(id, 'change-one', dev, { source: 'UPLOAD' }, FIRST)).rejects.toThrow('completed');
  });
  it('needs the client’s answer on a declined request too, without a photo', async () => {
    id = await newProject();
    await analyzer.runAnalysis(id, dev, 'We need a website. It should have a home page and a menu page. No blog please.');
    await scope.signBrief(id, client, (await review.clientProject(id, client, APP)).signature);
    await review.submitFeedback(id, client, { submitKey: 'want-blog', text: 'Can you add a blog?', mark }, BEFORE);
    await expect(addProof(id, 'want-blog', dev, { source: 'UPLOAD' }, FIRST)).rejects.toThrow('not in the signed brief');
    await review.markReady(id, dev);
    const decline = () => scope.decideRequest(id, 'want-blog', dev, { status: 'DECLINED', reason: 'Not agreed' });
    await decline();
    await expect(review.approveProject(id, client)).rejects.toThrow('Still open: #1');
    await reopen('want-blog', 0, 'We really need it');
    expect(await asDev('want-blog')).toMatchObject({ acceptance: 'REOPENED', decision: null, needsDecision: true });
    await decline();
    await accept('want-blog', 0);
    expect((await asClient('want-blog')).history.at(-1)!.text).toBe('Accepted that this is left out');
    // A new decision by the developer needs a new answer.
    await scope.decideRequest(id, 'want-blog', dev, { status: 'ACCEPTED', reason: '' });
    await expect(review.approveProject(id, client)).rejects.toThrow('Still open: #1');
    await addProof(id, 'want-blog', dev, { source: 'UPLOAD' }, FIRST);
    await accept('want-blog', 1);
    await review.approveProject(id, client);
  });
  it('removes every photo with the project', async () => {
    const p = await getProject(id, dev), photos = [p.feedback[0]!.imageId!, p.feedback[0]!.proofs![0]!.imageId];
    expect(await store().mget(photos.map(imageKey))).not.toContain(null);
    await (await import('@/services/repo')).deleteProject(p);
    expect(await store().mget(photos.map(imageKey))).toEqual([null, null]);
  });
});
