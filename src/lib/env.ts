import { createHash } from 'node:crypto';

const read = (...names: string[]) => names.map((n) => process.env[n]?.trim()).find(Boolean);

/**
 * Nothing is strictly required, so a first deployment always starts.
 * Vercel adds the Redis variables by itself when the database is connected to the project.
 */
export function env() {
  const url = read('KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL');
  const token = read('KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN');
  const appUrl = read('APP_URL');
  return {
    redis: url && token ? { url, token } : null,
    // Without AUTH_SECRET, sessions are signed with a key derived from the (secret) Redis token.
    // With neither, only the public demo accounts have known ids, so there is nothing to gain by forging a session.
    secret: createHash('sha256').update(`pw-session:${read('AUTH_SECRET') ?? token ?? 'temporary-demo'}`).digest(),
    appUrl: appUrl && URL.canParse(appUrl) ? appUrl : undefined,
    demo: read('DEMO_MODE') !== 'false',
    gemini: { key: read('GEMINI_API_KEY', 'GOOGLE_GENERATIVE_AI_API_KEY'), model: read('GEMINI_MODEL') ?? 'gemini-flash-lite-latest' },
    groq: { key: read('GROQ_API_KEY'), model: read('GROQ_MODEL') ?? 'openai/gpt-oss-20b' },
    chromePath: read('CHROME_PATH'),
  };
}
export const demoMode = () => env().demo;
