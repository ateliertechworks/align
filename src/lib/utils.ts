export const key = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
export const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
/** Not a secret. Used for client-side row ids (crypto.randomUUID needs https). */
export const uid = () => 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
export const formatDate = (d: Date | string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(d));
export function uniqueBy<T>(list: T[], by: (t: T) => string) {
  const seen = new Set<string>();
  return list.filter((x) => !seen.has(by(x)) && seen.add(by(x)));
}
