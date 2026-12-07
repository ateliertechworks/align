import type { RequirementKind } from '@/types';

const fold = (c: string) => c.normalize('NFKC').replace(/[‘’‚‛′]/g, "'").replace(/[“”„‟″]/g, '"').toLowerCase();

/** Same comparison as the evidence check, but remembers where every character came from. */
function folded(s: string) {
  let text = '';
  const at: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const c = /\s/.test(s[i]!) ? ' ' : fold(s[i]!);
    if (c === ' ' && (text === '' || text.endsWith(' '))) continue;
    text += c;
    for (let n = 0; n < c.length; n++) at.push(i);
  }
  return { text, at };
}
const wordy = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);

/** Where a quote sits in the request. Prefers whole words, so "nice" is not found inside "Venice". */
export function findQuote(source: string, quote: string): [number, number] | null {
  const s = folded(source), q = folded(quote).text.trim();
  if (q.length < 2) return null;
  let first = -1;
  for (let i = s.text.indexOf(q); i >= 0; i = s.text.indexOf(q, i + 1)) {
    if (first < 0) first = i;
    if (!(wordy(s.text[i - 1]) && wordy(q[0])) && !(wordy(s.text[i + q.length]) && wordy(q.at(-1)))) { first = i; break; }
  }
  return first < 0 ? null : [s.at[first]!, s.at[first + q.length - 1]! + 1];
}

export interface Segment { text: string; id: string | null; kind: RequirementKind | null }
interface Quoted { id: string; kind: RequirementKind; evidence: string | null }

/** Cuts the request into marked and unmarked pieces. A vague word wins over the confirmed sentence around it. */
export function segments(source: string, items: Quoted[]): Segment[] {
  const owner: (Quoted | null)[] = Array.from({ length: source.length }, () => null);
  for (const kind of ['CONFIRMED', 'UNCLEAR'] as const) {
    for (const i of items) {
      const r = i.kind === kind && i.evidence ? findQuote(source, i.evidence) : null;
      if (r) owner.fill(i, r[0], r[1]);
    }
  }
  const out: Segment[] = [];
  for (let i = 0, from = 0; i < source.length; i++) {
    if (owner[i + 1] === owner[i] && i + 1 < source.length) continue;
    out.push({ text: source.slice(from, i + 1), id: owner[i]?.id ?? null, kind: owner[i]?.kind ?? null });
    from = i + 1;
  }
  return out;
}
