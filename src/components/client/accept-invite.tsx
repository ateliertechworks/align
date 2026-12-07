'use client';
import { acceptInviteAction } from '@/app/actions/review';
import { useAction } from '@/components/ui/toast';

export function AcceptInvite({ token }: { token: string }) {
  const { run, busy } = useAction();
  return <button className="btn" disabled={busy} onClick={() => run<unknown>(() => acceptInviteAction(token))}>Accept invitation</button>;
}
