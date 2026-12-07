import { ClientProjectView } from '@/components/client/client-project-view';
import { AutoRefresh } from '@/components/shared/auto-refresh';
import { orNotFound, pageUser } from '@/lib/auth/session';
import { appOrigin } from '@/lib/url/origin';
import { clientProject } from '@/services/review';

export const metadata = { title: 'Project review' };

export default async function ClientProjectPage({ params }: { params: Promise<{ projectId: string }> }) {
  const user = await pageUser('CLIENT');
  const project = await orNotFound(clientProject((await params).projectId, user, await appOrigin()));
  return <><AutoRefresh /><ClientProjectView key={project.projectId + project.deployment?.url} project={project} /></>;
}
