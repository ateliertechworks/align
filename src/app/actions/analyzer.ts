'use server';
import { revalidatePath } from 'next/cache';
import { action } from '@/lib/action';
import { actionUser } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import * as analyzer from '@/services/analyzer';
import type { SessionUser } from '@/types';

async function run<T>(projectId: string, fn: (user: SessionUser) => Promise<T>, message?: string) {
  return action(async () => {
    const result = await fn(await actionUser('DEVELOPER'));
    revalidatePath(`/projects/${projectId}`, 'layout');
    return result;
  }, message);
}

export const analyzeAction = async (id: string, request: string) =>
  run(id, async (u) => {
    await rateLimit(`ai:${u.id}`, 30, 3600);
    return analyzer.runAnalysis(id, u, request);
  }, 'Analysis saved');
export const applyReplyAction = async (id: string, reply: string) =>
  run(id, async (u) => {
    await rateLimit(`ai:${u.id}`, 30, 3600);
    return analyzer.applyReply(id, u, reply);
  }, 'Analysis updated from the reply');
export const saveRequestAction = async (id: string, input: unknown) => run(id, (u) => analyzer.saveRequest(id, u, input));
export const saveBriefAction = async (id: string, input: unknown, v: number) => run(id, async (u) => analyzer.saveBrief(id, u, input, v));
export const saveChecklistAction = async (id: string, input: unknown, v: number) => run(id, async (u) => analyzer.saveChecklist(id, u, input, v));
export const saveQuestionsAction = async (id: string, input: unknown, v: number) => run(id, async (u) => analyzer.saveQuestions(id, u, input, v));
