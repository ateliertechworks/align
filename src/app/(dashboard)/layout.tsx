import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { pageUser } from '@/lib/auth/session';
import { isTemporary } from '@/lib/store';
import { pendingOf } from '@/services/projects';
import { projectsOf } from '@/services/repo';

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await pageUser('DEVELOPER');
  return <AppShell name={user.name} pending={pendingOf(await projectsOf(user)).length} temporary={isTemporary()}>{children}</AppShell>;
}
