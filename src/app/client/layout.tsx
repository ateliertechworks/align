import type { ReactNode } from 'react';
import { signOutAction } from '@/app/actions/auth';
import { InstallButton } from '@/components/pwa/install';
import { Logo } from '@/components/shared/logo';
import { TemporaryNote } from '@/components/ui/basics';
import { pageUser } from '@/lib/auth/session';
import { isTemporary } from '@/lib/store';

export default async function ClientLayout({ children }: { children: ReactNode }) {
  await pageUser('CLIENT');
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="row sp dark px-3.5 py-2.5 min-[821px]:px-6">
        <Logo />
        <div className="row"><InstallButton /><form action={async () => { 'use server'; await signOutAction(); }}><button className="btn g s">Sign out</button></form></div>
      </header>
      <main className="main flex-1">{isTemporary() && <TemporaryNote />}{children}</main>
    </div>
  );
}
