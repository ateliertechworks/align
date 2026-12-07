import { env } from '../env';

export interface AiProvider { name: 'gemini' | 'groq'; generateJson(system: string, user: string): Promise<string> }

async function post<T>(url: string, headers: Record<string, string>, body: unknown): Promise<T> {
  const r = await fetch(url, {
    method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(14_000),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${(await r.text()).slice(0, 300)}`);
  return (await r.json()) as T;
}

const gemini = (key: string, model: string): AiProvider => ({
  name: 'gemini',
  async generateJson(system, user) {
    const d = await post<{ candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] }>(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { 'x-goog-api-key': key },
      {
        systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
      });
    return d.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? '').join('') ?? '';
  },
});

const groq = (key: string, model: string): AiProvider => ({
  name: 'groq',
  async generateJson(system, user) {
    const d = await post<{ choices?: { message?: { content?: string } }[] }>(
      'https://api.groq.com/openai/v1/chat/completions', { authorization: `Bearer ${key}` },
      { model, temperature: 0.1, ...(model.includes('gpt-oss') ? { reasoning_effort: 'low' } : {}), response_format: { type: 'json_object' }, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] });
    return d.choices?.[0]?.message?.content ?? '';
  },
});

/** Small, fast models with a free plan, tried in this order. The last one is a second Gemini model with its own limit. */
export function providers(): AiProvider[] {
  const e = env();
  const list: AiProvider[] = [];
  if (e.gemini.key) list.push(gemini(e.gemini.key, e.gemini.model));
  if (e.groq.key) list.push(groq(e.groq.key, e.groq.model));
  if (e.gemini.key) list.push(gemini(e.gemini.key, 'gemini-flash-latest'));
  return list;
}
