import { z } from 'zod';

const s = z.string().trim().max(2000);
const req = s.min(1);
const cited = z.array(z.object({ text: req, evidence: s })).max(60).default([]);
/** The same question in English, for the developer. Only for clients who write in Tamil. */
const english = s.nullish();
const brief = z.object({ pages: cited, deliverables: cited, responsibilities: cited, constraints: cited, deadlines: cited });
const emptyBrief = { pages: [], deliverables: [], responsibilities: [], constraints: [], deadlines: [] };

export const analysisSchema = z.object({
  confirmed: z.array(z.object({ requirement: req, evidence: s, category: s.nullish() })).max(80),
  unclear: z.array(z.object({ requirement: req, evidence: s, explanation: s, question: req, questionEnglish: english })).max(60),
  missing: z.array(z.object({ item: req, whyItMatters: s, question: req, questionEnglish: english })).max(60),
  questions: z.array(z.object({ question: req, questionEnglish: english, priority: z.enum(['high', 'medium', 'low']).catch('medium') })).max(60).default([]),
  brief: brief.default(emptyBrief),
});
export type RawAnalysis = z.infer<typeof analysisSchema>;

export const replySchema = z.object({
  resolved: z.array(z.object({ id: req, answer: req, evidence: s })).max(100).default([]),
  brief: brief.omit({ pages: true }).default({ deliverables: [], responsibilities: [], constraints: [], deadlines: [] }),
});
export type RawReply = z.infer<typeof replySchema>;
