import type { ReactNode } from 'react';
import { FEEDBACK_LABEL, STATUS_LABEL } from '@/lib/config';
import { cx } from '@/lib/utils';
import type { FeedbackStatus, ProjectStatus } from '@/types';

export type Tone = 'ok' | 'warn' | 'bad';
export const Badge = ({ tone, children }: { tone?: Tone; children: ReactNode }) => <span className={cx('badge', tone && `b-${tone}`)}>{children}</span>;

export const StatusBadge = ({ status, archived }: { status: ProjectStatus; archived?: boolean }) =>
  archived ? <Badge>Archived</Badge>
    : status === 'IN_REVIEW' ? <span className="badge b-mix">{STATUS_LABEL[status]}</span>
    : <Badge tone={status === 'COMPLETED' ? 'ok' : status === 'READY_FOR_APPROVAL' ? 'warn' : undefined}>{STATUS_LABEL[status]}</Badge>;
export const FeedbackBadge = ({ status }: { status: FeedbackStatus }) =>
  <Badge tone={status === 'COMPLETED' ? 'ok' : status === 'PENDING' ? 'warn' : undefined}>{FEEDBACK_LABEL[status]}</Badge>;

/** Shown on a deployment without Redis. */
export const TemporaryNote = () => (
  <p className="hint" role="status"><b>Data is temporary.</b> Connect the free Upstash Redis in Vercel (Storage) and redeploy, otherwise accounts and projects can disappear at any time.</p>
);

export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="empty"><b>{title}</b>{children && <div className="sm stack items-center">{children}</div>}</div>
);
