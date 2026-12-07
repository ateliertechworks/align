import { env } from '@/lib/env';
import { store } from '@/lib/store';

export const dynamic = 'force-dynamic';

/** Open this after deploying to check the setup. Shows only yes/no facts, never values. */
export async function GET() {
  const e = env();
  let working = true;
  try {
    await store().get('health');
  } catch (err) {
    console.error(err);
    working = false;
  }
  return Response.json(
    { ok: working, storage: !working ? 'error' : e.redis ? 'redis' : 'temporary (connect Upstash Redis)', ai: { gemini: !!e.gemini.key, groq: !!e.groq.key } },
    { status: working ? 200 : 503 });
}
