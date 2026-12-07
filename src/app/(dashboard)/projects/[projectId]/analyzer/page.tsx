import { Analyzer } from '@/components/analyzer/analyzer';
import { orNotFound, pageUser } from '@/lib/auth/session';
import { getWorkspace } from '@/services/analyzer';

export const metadata = { title: 'Requirement Analyzer' };
export const maxDuration = 60; // Server actions on this page call the AI provider.

export default async function AnalyzerPage({ params }: { params: Promise<{ projectId: string }> }) {
  const user = await pageUser('DEVELOPER');
  const { state, site } = await orNotFound(getWorkspace((await params).projectId, user));
  return <Analyzer key={state.projectId} initial={state} site={site} />;
}
