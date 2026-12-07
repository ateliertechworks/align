import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { demoMode } from '@/lib/env';
import { AppError } from '@/lib/errors';
import { createId } from '@/lib/id';
import { store } from '@/lib/store';
import { passwordSchema, profileSchema, signInSchema, signUpSchema } from '@/lib/validation';
import type { SessionUser } from '@/types';

export interface User extends SessionUser { passwordHash: string; sessionVersion: number }

/** Public on purpose: shown on the sign-in page while demo mode is on. These accounts live in code, not in the database. */
export const DEMO_PASSWORD = 'demo-password';
const demo = (id: string, email: string, name: string, role: User['role']): User => ({ id, email, name, role, isDemo: true, passwordHash: '', sessionVersion: 0 });
export const DEMO_DEVELOPER = demo('demo-developer', 'demo.developer@example.com', 'Demo Developer', 'DEVELOPER');
export const DEMO_CLIENT = demo('demo-client', 'demo.client@example.com', 'Demo Client', 'CLIENT');
const demoUsers = [DEMO_DEVELOPER, DEMO_CLIENT];

const userKey = (id: string) => `user:${id}`, emailKey = (email: string) => `email:${email}`;

export async function findUser(id: string): Promise<User | null> {
  const d = demoUsers.find((u) => u.id === id);
  if (d) return demoMode() ? d : null;
  const raw = await store().get(userKey(id));
  return raw ? (JSON.parse(raw) as User) : null;
}

let unknown: Promise<string> | undefined;
export async function signIn(input: z.input<typeof signInSchema>): Promise<User> {
  const { email, password } = signInSchema.parse(input);
  const bad = new AppError('Invalid email or password.');
  const d = demoUsers.find((u) => u.email === email);
  if (d) {
    if (demoMode() && password === DEMO_PASSWORD) return d;
    throw bad;
  }
  const id = await store().get(emailKey(email));
  const user = id ? await findUser(id) : null;
  // Same amount of work whether or not the email exists.
  const ok = await bcrypt.compare(password, user?.passwordHash ?? (await (unknown ??= bcrypt.hash('unused', 12))));
  if (!user || !ok) throw bad;
  return user;
}

async function claimEmail(email: string, id: string) {
  const message = 'An account with this email already exists.';
  if (demoUsers.some((u) => u.email === email) || !(await store().set(emailKey(email), id, { nx: true }))) throw new AppError(message, { email: message });
}
const save = (u: User) => store().set(userKey(u.id), JSON.stringify(u));

export async function signUp(input: z.input<typeof signUpSchema>): Promise<User> {
  const { password, ...data } = signUpSchema.parse(input);
  const user: User = { ...data, id: createId(), isDemo: false, passwordHash: await bcrypt.hash(password, 12), sessionVersion: 0 };
  // The user first, the email second: a failure in between leaves no email that can never sign in.
  await save(user);
  try {
    await claimEmail(user.email, user.id);
  } catch (e) {
    await store().del(userKey(user.id));
    throw e;
  }
  return user;
}

async function editable(user: SessionUser) {
  if (user.isDemo) throw new AppError('The shared demo account cannot be changed. Create your own account to edit this.');
  const u = await findUser(user.id);
  if (!u) throw new AppError('Not found.');
  return u;
}

export async function updateProfile(user: SessionUser, input: z.input<typeof profileSchema>) {
  const u = await editable(user);
  const data = profileSchema.parse(input);
  if (data.email !== u.email) await claimEmail(data.email, u.id);
  await save({ ...u, ...data });
  if (data.email !== u.email) await store().del(emailKey(u.email));
}

/** Signs out every other session by raising sessionVersion. */
export async function changePassword(user: SessionUser, input: z.input<typeof passwordSchema>) {
  const u = await editable(user);
  const { current, next } = passwordSchema.parse(input);
  if (!(await bcrypt.compare(current, u.passwordHash))) throw new AppError('Your current password is not correct.', { current: 'Your current password is not correct.' });
  const updated = { ...u, passwordHash: await bcrypt.hash(next, 12), sessionVersion: u.sessionVersion + 1 };
  await save(updated);
  return updated;
}
