import type { Priority } from '@/types';

const HIGH = /budget|deadline|launch|\bdate\b|asap|payment|how many pages|number of pages|finished|definition of done|must[- ]have|scope|which one is right|what to deliver/i;
const LOW = /technology|platform preference|nice to have|colou?r|font/i;

/** High: changes price, time or scope. Low: can be settled while building. */
export const priorityOf = (text: string): Priority => (HIGH.test(text) ? 'high' : LOW.test(text) ? 'low' : 'medium');
export const PRIORITIES: Priority[] = ['high', 'medium', 'low'];
export const byPriority = <T extends { question: string; priority?: Priority }>(list: T[]) =>
  [...list].sort((a, b) => PRIORITIES.indexOf(a.priority ?? priorityOf(a.question)) - PRIORITIES.indexOf(b.priority ?? priorityOf(b.question)));
