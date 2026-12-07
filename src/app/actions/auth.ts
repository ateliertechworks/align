'use server';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { action } from '@/lib/action';
import { actionUser, createSession, destroySession, homeFor } from '@/lib/auth/session';
import { demoMode } from '@/lib/env';
import { AppError } from '@/lib/errors';
import { rateLimit } from '@/lib/rate-limit';
import { DEMO_PROJECT, ensureDemo, resetDemo } from '@/services/demo';
import * as users from '@/services/users';

const ip = async () => (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
/** Only invitation pages may be used as a return address, so there is no open redirect. */
const safeNext = (n: unknown) => (typeof n === 'string' && /^\/invite\/[\w-]{20,100}$/.test(n) ? n : null);

export async function signInAction(form: FormData) {
  return action(async () => {
    const email = String(form.get('email') ?? '').trim().toLowerCase().slice(0, 254);
    await rateLimit(`login-ip:${await ip()}`, 50, 900);
    await rateLimit(`login:${await ip()}:${email}`, 10, 900);
    const user = await users.signIn({ email, password: String(form.get('password') ?? '') });
    await createSession(user);
    redirect(safeNext(form.get('next')) ?? homeFor(user.role));
  });
}

export async function signUpAction(form: FormData) {
  return action(async () => {
    await rateLimit(`signup:${await ip()}`, 20, 3600);
    const g = (k: string) => String(form.get(k) ?? '');
    const user = await users.signUp({
      name: g('name'), email: g('email'), password: g('password'), role: g('role') === 'CLIENT' ? 'CLIENT' : 'DEVELOPER',
    });
    await createSession(user);
    redirect(safeNext(form.get('next')) ?? homeFor(user.role));
  });
}

export async function demoSignInAction(role: 'DEVELOPER' | 'CLIENT') {
  return action(async () => {
    if (!demoMode()) throw new AppError('Demo accounts are switched off.');
    await rateLimit(`demo:${await ip()}`, 60, 900);
    await ensureDemo();
    await createSession(role === 'CLIENT' ? users.DEMO_CLIENT : users.DEMO_DEVELOPER);
    redirect(role === 'CLIENT' ? `/client/projects/${DEMO_PROJECT}` : `/projects/${DEMO_PROJECT}/analyzer`);
  });
}

export async function signOutAction(next?: string) {
  await destroySession();
  const n = safeNext(next);
  redirect(n ? `/sign-in?next=${encodeURIComponent(n)}` : '/sign-in');
}

export async function updateProfileAction(form: FormData) {
  return action(async () => {
    await users.updateProfile(await actionUser('DEVELOPER'), { name: String(form.get('name') ?? ''), email: String(form.get('email') ?? '') });
    revalidatePath('/', 'layout');
  }, 'Profile saved');
}
export async function changePasswordAction(form: FormData) {
  return action(async () => {
    const user = await actionUser();
    await rateLimit(`password:${user.id}`, 10, 900);
    await createSession(await users.changePassword(user, { current: String(form.get('current') ?? ''), next: String(form.get('next') ?? '') }));
  }, 'Password changed');
}
export async function resetDemoAction() {
  return action(async () => {
    await resetDemo(await actionUser('DEVELOPER'));
    revalidatePath('/', 'layout');
  }, 'Demo data restored');
}
