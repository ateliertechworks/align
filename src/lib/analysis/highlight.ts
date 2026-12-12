import type { RequirementKind } from '@/types';

// Tamil vowels can be stored as one sign or as two; NFKD always gives two. Invisible joiners are left out.
const fold = (c: string) => c.replace(/[\u200b-\u200d]/g, '').normalize(/[\u0b80-\u0bff]/.test(c) ? 'NFKD' : 'NFKC').replace(/[‘’‚‛′]/g, "'").replace(/[“”„‟″]/g, '"').toLowerCase();

/** Same comparison as the evidence check, but remembers where every character came from. */
function foldText(s: string) {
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
// One request is searched for many quotes in a row, so the last long text is kept.
let last: { s: string; f: ReturnType<typeof foldText> } | null = null;
const folded = (s: string) => (last?.s === s ? last : (last = { s, f: foldText(s) })).f;
// Only for scripts that put spaces between words.
const wordy = (c: string | undefined) => !!c && /[\p{Script=Latin}\p{N}]/u.test(c);

/** Every place where a quote sits in the text as whole words, so "nice" is not found inside "Venice". A plural may follow: "contact page" is in "contact pages". */
export function findQuotes(source: string, quote: string): [number, number][] {
  const s = folded(source), q = foldText(quote).text.trim(), out: [number, number][] = [];
  if (q.length < 2) return out;
  for (let i = s.text.indexOf(q); i >= 0; i = s.text.indexOf(q, i + 1)) {
    const rest = s.text.slice(i + q.length);
    if ((wordy(s.text[i - 1]) && wordy(q[0])) || (wordy(q.at(-1)) && wordy(rest[0]) && !/^e?s(?![\p{L}\p{N}])/u.test(rest))) continue;
    out.push([s.at[i]!, s.at[i + q.length - 1]! + 1]);
  }
  return out;
}
export const findQuote = (source: string, quote: string) => findQuotes(source, quote)[0] ?? null;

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
