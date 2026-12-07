import type { CSSProperties, ReactNode } from 'react';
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

const HUES = ['#2b4d70', '#7a3d5c', '#a8481f', '#8a5a00', '#56692f', '#3b6488'];
export const Avatar = ({ name }: { name: string }) => (
  <span className="avatar" aria-hidden style={{ '--a': HUES[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % HUES.length] } as CSSProperties}>{name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()}</span>
);

export const percent = (c: { settled: number; total: number }) => (c.total ? Math.round((c.settled / c.total) * 100) : 0);
/** Share of the points in a request that are settled. */
export const ClarityRing = ({ value, size = 62 }: { value: number; size?: number }) => (
  <span className="ringbox" role="img" aria-label={`Clarity ${value}%`}>
    <svg width={size} height={size} viewBox="0 0 40 40" className="-rotate-90"><circle cx="20" cy="20" r="17" strokeWidth="4" /><circle cx="20" cy="20" r="17" strokeWidth="4" pathLength={100} strokeDasharray={100} strokeDashoffset={100 - value} opacity={value ? 1 : 0} /></svg><b style={{ fontSize: size * 0.25 }}>{value}%</b>
  </span>
);

export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="empty"><b>{title}</b>{children && <div className="sm stack items-center">{children}</div>}</div>
);
