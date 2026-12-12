import type { ZodType } from 'zod';
import { validateAnalysis, type Analysis } from './evidence';
import { analysisPrompt, replyPrompt } from './prompts';
import { languageOf } from '../analysis/tamil';
import { providers, type AiProvider } from './provider';
import { ruleAnalysis } from './rules';
import { analysisSchema, replySchema, type RawReply } from './schema';

/**
 * Tries every configured AI, then every one once more. Output must match the schema exactly.
 * Returns null when none answers in time, so the app keeps working when a free plan is at its limit.
 */
export async function askJson<T>(system: string, input: unknown, schema: ZodType<T>, list: AiProvider[] = providers(), budget = 40_000): Promise<{ data: T; by: string } | null> {
  const end = Date.now() + budget;
  for (const p of [...list, ...list]) {
    if (Date.now() > end) break;
    try {
      const text = await p.generateJson(system, JSON.stringify(input));
      return { data: schema.parse(JSON.parse(text.replace(/^\s*```(?:json)?|```\s*$/g, ''))), by: p.name };
    } catch (e) {
      console.error(`AI ${p.name} failed:`, e instanceof Error ? e.message.slice(0, 400) : e);
    }
  }
  return null;
}

export async function analyzeRequest(text: string): Promise<{ analysis: Analysis; by: string }> {
  const ai = await askJson(analysisPrompt(languageOf(text)), { clientRequest: text }, analysisSchema);
  return { analysis: validateAnalysis(ai?.data ?? ruleAnalysis(text), text), by: ai?.by ?? 'rules' };
}

export async function analyzeReply(input: {
  clientRequest: string;
  answers: { question: string; answer: string }[];
  openItems: { id: string; kind: string; text: string; question: string | null }[];
}): Promise<RawReply | null> {
  return (await askJson(replyPrompt(languageOf(input.answers.map((a) => a.answer).join('\n'))), input, replySchema))?.data ?? null;
}
