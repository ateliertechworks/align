import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { pageUser } from '@/lib/auth/session';
import { isTemporary } from '@/lib/store';
import { pendingOf } from '@/services/projects';
import { projectsOf } from '@/services/repo';

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const user = await pageUser('DEVELOPER'), all = await projectsOf(user);
  const projects = all.filter((p) => !p.archived).map((p) => ({ id: p.id, title: p.title, client: p.clientName }));
  return <AppShell name={user.name} pending={pendingOf(all).length} temporary={isTemporary()} projects={projects}>{children}</AppShell>;
}
