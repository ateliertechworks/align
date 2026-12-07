import 'server-only';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { env } from '../env';
import { AppError } from '../errors';
import { findUser } from '@/services/users';
import type { SessionUser } from '@/types';

export const COOKIE = 'pw_session';
const MAX_AGE = 60 * 60 * 24 * 14;
const secret = () => env().secret;

export async function createSession(user: { id: string; sessionVersion: number }) {
  const token = await new SignJWT({ v: user.sessionVersion })
    .setProtectedHeader({ alg: 'HS256' }).setSubject(user.id).setIssuedAt().setExpirationTime(`${MAX_AGE}s`).sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: 'lax', path: '/', maxAge: MAX_AGE,
    // `next start` on plain http://localhost must still work; Vercel is always https.
    secure: !!process.env.VERCEL || !!env().appUrl?.startsWith('https://'),
  });
}
export const destroySession = async () => void (await cookies()).delete(COOKIE);

/** Checks the signature and then that the user still exists. Cached for one request only. */
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  let sub: string | undefined, v: unknown;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ['HS256'] });
    sub = payload.sub;
    v = payload.v;
  } catch {
    return null;
  }
  if (!sub) return null;
  const u = await findUser(sub);
  if (!u || u.sessionVersion !== v) return null;
  return { id: u.id, name: u.name, email: u.email, role: u.role, isDemo: u.isDemo };
});

export const homeFor = (role: SessionUser['role']) => (role === 'DEVELOPER' ? '/dashboard' : '/client/projects');

/** For pages: redirects signed-out visitors and hides the other role's area. */
export async function pageUser(role: SessionUser['role']) {
  const u = await currentUser();
  if (!u) redirect('/sign-in');
  if (u.role !== role) redirect(homeFor(u.role));
  return u;
}
/** For server actions. */
export async function actionUser(role?: SessionUser['role']) {
  const u = await currentUser();
  if (!u) throw new AppError('Your session has ended. Please sign in again.');
  if (role && u.role !== role) throw new AppError('Not found.');
  return u;
}
/** Turns a service-level "not found" into Next's 404 page. */
export async function orNotFound<T>(p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof AppError) notFound();
    throw e;
  }
}
