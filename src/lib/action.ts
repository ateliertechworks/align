import { unstable_rethrow } from 'next/navigation';
import { ZodError } from 'zod';
import type { ActionResult } from '@/types';
import { AppError } from './errors';

/** Runs a server action body and turns every failure into a friendly, typed result. */
export async function action<T>(fn: () => Promise<T>, message?: string): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn(), message };
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof AppError) return { ok: false, error: e.message, fieldErrors: e.fieldErrors };
    if (e instanceof ZodError) {
      const fieldErrors: Record<string, string> = {};
      for (const i of e.issues) fieldErrors[i.path.join('.')] ??= i.message;
      return { ok: false, error: e.issues[0]?.message ?? 'Please check the form.', fieldErrors };
    }
    console.error(e);
    return { ok: false, error: 'Something went wrong. Please try again.' };
  }
}
