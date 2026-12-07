import { key, uniqueBy } from '../utils';
import type { RawAnalysis } from './schema';

const normalise = (s: string) =>
  s.normalize('NFKC').replace(/[‘’‚‛′]/g, "'").replace(/[“”„‟″]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();

/** True only when the quote really is in the source text. */
export function hasEvidence(quote: string, source: string) {
  const q = normalise(quote);
  return q.length >= 2 && normalise(source).includes(q);
}

export interface Analysis {
  confirmed: { text: string; evidence: string; category: string }[];
  unclear: { text: string; evidence: string; explanation: string; question: string }[];
  missing: { text: string; explanation: string; question: string }[];
  extraQuestions: string[];
  brief: Record<'pages' | 'deliverables' | 'responsibilities' | 'constraints' | 'deadlines', string[]>;
}

/** Keeps only claims backed by an exact quote. Unsupported items are demoted to Missing. */
export function validateAnalysis(raw: RawAnalysis, source: string): Analysis {
  const missing = raw.missing.map((m) => ({ text: m.item, explanation: m.whyItMatters, question: m.question }));
  const demote = (text: string, question?: string) => {
    missing.push({
      text,
      explanation: 'This could not be matched to the original text; verify with the client.',
      question: question ?? `Can you confirm whether this is required: ${text.replace(/[.?!]$/, '')}?`,
    });
    return false;
  };
  const confirmed = raw.confirmed
    .filter((c) => hasEvidence(c.evidence, source) || demote(c.requirement))
    .map((c) => ({ text: c.requirement, evidence: c.evidence, category: c.category || 'General' }));
  const unclear = raw.unclear
    .filter((u) => hasEvidence(u.evidence, source) || demote(u.requirement, u.question))
    .map((u) => ({ text: u.requirement, evidence: u.evidence, explanation: u.explanation, question: u.question }));
  const rank = { high: 0, medium: 1, low: 2 };
  const cited = (l: { text: string; evidence: string }[]) => l.filter((x) => hasEvidence(x.evidence, source)).map((x) => x.text);
  return {
    confirmed: uniqueBy(confirmed, (c) => key(c.text)),
    unclear: uniqueBy(unclear, (c) => key(c.text)),
    missing: uniqueBy(missing, (c) => key(c.text)),
    extraQuestions: [...raw.questions].sort((a, b) => rank[a.priority] - rank[b.priority]).map((q) => q.question),
    brief: {
      pages: cited(raw.brief.pages),
      deliverables: cited(raw.brief.deliverables),
      responsibilities: cited(raw.brief.responsibilities),
      constraints: cited(raw.brief.constraints),
      deadlines: cited(raw.brief.deadlines),
    },
  };
}
