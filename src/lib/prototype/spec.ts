import type { Brief } from '@/types';
import { partsIn, SITE_PARTS } from '../analysis/site-parts';
import { lines } from '../utils';

export const PROTOTYPE_STYLES = ['fresh', 'warm', 'bold', 'calm'] as const;
export type PrototypeStyle = (typeof PROTOTYPE_STYLES)[number];

export interface Prototype {
  token: string; style: PrototypeStyle; name: string; line: string;
  pages: { id: string; label: string }[];
  features: string[];
  /** Shown on the prototype itself, so a gap is never mistaken for a decision. */
  open: string[];
  /** To notice that the brief was edited afterwards. */
  briefVersion: number;
  revision: number;
}

/** Reads only the brief the developer reviewed. Nothing is added to it, except that every website needs a first page. */
export function buildPrototype(title: string, description: string, brief: Brief): Pick<Prototype, 'name' | 'line' | 'pages' | 'features' | 'open'> {
  const stated = [brief.confirmed, brief.pages, brief.deliverables].join('\n');
  const found = new Set(partsIn(stated).map((p) => p.id));
  if (found.has('form')) found.add('contact');
  found.add('home');
  return {
    name: title.replace(/\s*\(demo data\)\s*$/i, '').trim(), line: description.replace(/\s*demo data\.?\s*$/i, '').trim(),
    pages: SITE_PARTS.filter((p) => p.kind === 'page' && found.has(p.id)).map(({ id, label }) => ({ id, label })),
    features: SITE_PARTS.filter((p) => p.kind === 'feature' && found.has(p.id)).map((p) => p.id),
    open: lines(brief.unresolved).map((l) => l.replace(/\s*\((unclear|missing)\)$/i, '').slice(0, 160)).slice(0, 12),
  };
}
export const prototypePath = (token: string, page: string) => `/p/${token}/${page}`;
