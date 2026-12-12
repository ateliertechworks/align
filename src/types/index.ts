export type Role = 'DEVELOPER' | 'CLIENT';
export type ProjectStatus = 'PLANNING' | 'IN_REVIEW' | 'READY_FOR_APPROVAL' | 'COMPLETED';
export type FeedbackStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
export type EmbedStatus = 'EMBEDDABLE' | 'BLOCKED' | 'UNKNOWN';
export type RequirementKind = 'CONFIRMED' | 'UNCLEAR' | 'MISSING';
export type DeviceMode = 'DESKTOP' | 'MOBILE';
export type MarkShape = 'CIRCLE' | 'BOX';
/** Scope Guard: is a change request covered by the brief the client signed? */
export type ScopeVerdict = 'IN_BRIEF' | 'NEW';
export type ScopeDecisionStatus = 'ACCEPTED' | 'DECLINED';

export type ActionResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  isDemo: boolean;
}

export const BRIEF_KEYS = [
  'overview', 'confirmed', 'pages', 'deliverables', 'responsibilities', 'constraints', 'deadlines', 'unresolved',
] as const;
export type BriefKey = (typeof BRIEF_KEYS)[number];
export type Brief = Record<BriefKey, string>;

export interface Requirement {
  id: string;
  kind: RequirementKind;
  text: string;
  evidence: string | null;
  category: string | null;
  explanation: string | null;
  suggestedQuestion: string | null;
  sourceKind: RequirementKind | null;
  sourceText: string | null;
}
export type Priority = 'high' | 'medium' | 'low';
/** Priority is missing on questions the developer added by hand. */
export interface Question { id: string; question: string; requirementId: string | null; priority?: Priority }
export interface ChecklistItem { id: string; title: string; done: boolean; auto: boolean }

export interface AnalyzerState {
  projectId: string;
  title: string;
  clientName: string;
  locked: boolean;
  originalRequest: string;
  replyText: string;
  replyNote: string;
  analyzed: boolean;
  /** Who produced the analysis: 'gemini', 'groq' or 'rules' (the basic fallback). */
  analyzedBy: string;
  requirements: Requirement[];
  questions: Question[];
  draftMessage: string;
  draftAuto: boolean;
  brief: Brief;
  checklist: ChecklistItem[];
  versions: { brief: number; questions: number; checklist: number };
}

/** A marked area in CSS pixels of the whole page (not of the screen), so it can be found again at any scroll position. */
export interface Mark {
  shape: MarkShape;
  left: number; top: number; width: number; height: number;
  device: DeviceMode;
  viewW: number;
  /** Full height of the page when the photo was taken. */
  pageH: number;
  /** null when the client marked a picture of their own. */
  pagePath: string | null;
}
export interface SitePage { path: string; label: string }

/** A brief as the client signed it. Never changed afterwards: later requests are compared with it. */
export interface SignedBrief {
  /** 1 for the first signature, 2 for the next one, and so on. */
  version: number;
  brief: Brief;
  /** The working brief's version at the moment of signing. */
  briefVersion: number;
  signedBy: string; signedById: string; signedAt: string;
}
/** The result of comparing one change request with the signed brief. */
export interface ScopeCheck {
  verdict: ScopeVerdict;
  /** The exact line of the signed brief that covers the request, or that excludes it. */
  line: string | null;
  section: BriefKey | null;
  /** The line rules the request out ("No blog"). */
  excluded: boolean;
  /** The signed version it was compared with. */
  signedVersion: number;
}
export interface ScopeDecision { status: ScopeDecisionStatus; reason: string; by: string; at: string }
export interface HistoryEntry { at: string; by: string; text: string }

export interface FeedbackView {
  id: string;
  number: number;
  text: string;
  status: FeedbackStatus;
  createdAt: string;
  mark: Mark | null;
  imageId: string | null;
  response: string;
  /** Marked on an earlier website. Its page may not exist on the current one. */
  elsewhere: boolean;
  /** null when no brief was signed when the request was sent. */
  scope: ScopeCheck | null;
  decision: ScopeDecision | null;
  /** A new request that nobody has accepted yet: work on it may not start. */
  needsDecision: boolean;
  history: HistoryEntry[];
}
