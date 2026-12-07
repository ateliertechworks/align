'use server';
import { revalidatePath } from 'next/cache';
import { action } from '@/lib/action';
import { actionUser } from '@/lib/auth/session';
import type { ProjectInput } from '@/lib/validation';
import * as projects from '@/services/projects';

export async function saveProjectAction(id: string | null, input: ProjectInput) {
  return action(async () => {
    const user = await actionUser('DEVELOPER');
    if (id) await projects.updateProject(id, user, input);
    const projectId = id ?? (await projects.createProject(user, input)).id;
    revalidatePath('/', 'layout');
    return { projectId };
  }, 'Project saved');
}
export async function archiveProjectAction(id: string, archived: boolean) {
  return action(async () => {
    await projects.setArchived(id, await actionUser('DEVELOPER'), archived);
    revalidatePath('/', 'layout');
  }, archived ? 'Project archived' : 'Project restored');
}
