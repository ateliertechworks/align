import { z } from 'zod';
import { AppError } from '@/lib/errors';
import { buildPrototype, prototypePath, PROTOTYPE_STYLES, type Prototype } from '@/lib/prototype/spec';
import { store } from '@/lib/store';
import { newToken } from '@/lib/tokens';
import type { SessionUser } from '@/types';
import { assertEditable, getProject, prototypeKey, readProject, updateProjectDoc } from './repo';

/** Makes the prototype from the current brief, or updates it. The address stays the same, so earlier marks still fit. */
export async function createPrototype(id: string, user: SessionUser, input: unknown) {
  const style = z.enum(PROTOTYPE_STYLES).parse(input);
  const before = await getProject(id, user, 'DEVELOPER');
  assertEditable(before);
  if (!before.analyzed) throw new AppError('Analyse the client request first.');
  const token = before.prototype?.token ?? newToken();
  await store().set(prototypeKey(token), id);
  await updateProjectDoc(id, user, (p) => {
    assertEditable(p);
    const made = buildPrototype(p.title, p.description, p.brief), own = p.prototype?.token ?? token;
    p.prototype = { ...made, token: own, style, briefVersion: p.versions.brief, revision: (p.prototype?.revision ?? 0) + 1 };
    p.deployment = {
      url: prototypePath(own, 'home'), embedStatus: 'EMBEDDABLE', scriptDetected: true,
      pages: made.pages.map((x) => ({ path: prototypePath(own, x.id), label: x.label })),
    };
    if (p.status === 'PLANNING') p.status = 'IN_REVIEW';
  });
}

export async function findPrototype(token: string): Promise<Prototype | null> {
  if (!/^[\w-]{43}$/.test(token)) return null;
  const id = await store().get(prototypeKey(token));
  const p = id ? await readProject(id) : null;
  return p && !p.archived && p.prototype?.token === token ? p.prototype : null;
}
