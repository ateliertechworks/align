import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth/auth-form';
import { currentUser, homeFor } from '@/lib/auth/session';
import { demoMode } from '@/lib/env';
import { DEMO_CLIENT, DEMO_DEVELOPER, DEMO_PASSWORD } from '@/services/users';

export const metadata = { title: 'Sign in' };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const user = await currentUser();
  if (user) redirect(homeFor(user.role));
  const { next } = await searchParams;
  const demo = demoMode() ? { developer: DEMO_DEVELOPER.email, client: DEMO_CLIENT.email, password: DEMO_PASSWORD } : null;
  return <AuthForm mode="in" next={typeof next === 'string' ? next : ''} demo={demo} />;
}
