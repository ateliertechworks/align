import { z } from 'zod';
import { BRIEF_KEYS, type BriefKey } from '@/types';
import { CATEGORIES, REQUEST_MAX } from './config';
import { isPagePath } from './url/page-path';

const text = (max: number, label: string) =>
  z.string().trim().min(1, `${label} is required.`).max(max, `${label} is too long (max ${max} characters).`);
const long = z.string().max(20000, 'This text is too long.');
export const email = z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address.'));
// bcrypt only reads the first 72 bytes.
export const newPassword = z.string().min(8, 'Password must be at least 8 characters.')
  .refine((p) => new TextEncoder().encode(p).length <= 72, 'Password is too long.');
export const id = z.string().regex(/^[\w-]{8,40}$/, 'Invalid id.');

export const signInSchema = z.object({ email, password: z.string().min(1, 'Enter your password.').max(200) });
export const signUpSchema = z.object({
  name: text(80, 'Name'), email, password: newPassword, role: z.enum(['DEVELOPER', 'CLIENT']),
});
export const profileSchema = z.object({ name: text(80, 'Name'), email });
export const passwordSchema = z.object({ current: z.string().min(1, 'Enter your current password.').max(200), next: newPassword });

export const projectSchema = z.object({
  title: text(120, 'Title'),
  category: z.enum(CATEGORIES, { error: 'Choose a category.' }),
  description: z.string().trim().max(1000, 'Description is too long.').default(''),
  clientName: text(80, 'Client name'),
  clientEmail: email,
  clientContact: z.string().trim().max(120, 'Contact is too long.').default(''),
});
export type ProjectInput = z.infer<typeof projectSchema>;

export const requestSchema = z.object({
  originalRequest: z.string().max(REQUEST_MAX, `The request is too long (max ${REQUEST_MAX} characters).`),
  replyText: long,
});
export const briefSchema = z.object(Object.fromEntries(BRIEF_KEYS.map((k) => [k, long])) as Record<BriefKey, typeof long>);
export const version = z.number().int().nonnegative();
export const checklistSchema = z.array(z.object({ id, title: z.string().max(1000), done: z.boolean() })).max(300, 'Too many checklist items.');
export const questionsSchema = z.object({
  items: z.array(z.object({ id, question: z.string().max(1000) })).max(100, 'Too many questions.'),
  draftMessage: long,
  draftAuto: z.boolean(),
});

const px = z.number().int().min(0).max(100_000);
export const markSchema = z.object({
  shape: z.enum(['CIRCLE', 'BOX']), left: px, top: px, width: px, height: px,
  device: z.enum(['DESKTOP', 'MOBILE']), viewW: px.min(100), pageH: px.min(1),
  pagePath: z.string().refine(isPagePath, 'Invalid page path.').nullable(),
});
export const feedbackSchema = z.object({ submitKey: id, text: text(4000, 'Feedback'), mark: markSchema.nullable() });
export const feedbackUpdateSchema = z.object({
  status: z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED']).optional(),
  response: z.string().trim().max(4000, 'Response is too long.').optional(),
});

export const proofSchema = z.object({ source: z.enum(['CAPTURE', 'UPLOAD']) });
export const changeDecisionSchema = z.object({
  status: z.enum(['ACCEPTED', 'REOPENED']),
  note: z.string().trim().max(1000, 'Note is too long.').default(''),
  /** How many updated photos the client had seen: nobody accepts a photo they did not look at. */
  round: version,
});

export const signBriefSchema = z.object({ briefVersion: version });
export const decisionSchema = z.object({
  status: z.enum(['ACCEPTED', 'DECLINED']),
  reason: z.string().trim().max(1000, 'Reason is too long.').default(''),
});
