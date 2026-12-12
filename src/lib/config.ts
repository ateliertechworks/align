export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || 'Align';
export const CATEGORIES = ['Website', 'Web app', 'E-commerce', 'Landing page', 'Other'] as const;
export const REQUEST_MIN = 30;
export const REQUEST_MAX = 8000;
export const MAX_IMAGE_BYTES = 1024 * 1024;
export const INVITE_DAYS = 7;
export const TBC = 'To be confirmed';
/** Virtual viewport widths, so developer and client always see the same page layout. */
export const VIEW_WIDTH = { DESKTOP: 1280, MOBILE: 390 } as const;

export const STATUS_LABEL = {
  PLANNING: 'Planning', IN_REVIEW: 'In review', READY_FOR_APPROVAL: 'Ready for approval', COMPLETED: 'Completed',
} as const;
export const FEEDBACK_LABEL = { PENDING: 'Pending', IN_PROGRESS: 'In progress', COMPLETED: 'Completed' } as const;
export const SCOPE_LABEL = { IN_BRIEF: 'In the brief', NEW: 'New request' } as const;
export const DECISION_LABEL = { ACCEPTED: 'Accepted', DECLINED: 'Declined' } as const;
export const ACCEPTANCE_LABEL = { WAITING: 'Not finished yet', REVIEW: 'Waiting for review', ACCEPTED: 'Accepted', REOPENED: 'Reopened' } as const;
export const BRIEF_LABEL = {
  overview: 'Overview', confirmed: 'Confirmed requirements', pages: 'Pages and features requested',
  deliverables: 'Deliverables', responsibilities: 'Responsibilities', constraints: 'Constraints',
  deadlines: 'Deadlines', unresolved: 'Unresolved information',
} as const;
