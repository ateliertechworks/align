import Link from 'next/link';
import { redirect } from 'next/navigation';
import { signOutAction } from '@/app/actions/auth';
import { AcceptInvite } from '@/components/client/accept-invite';
import { currentUser } from '@/lib/auth/session';
import { inspectInvitation } from '@/services/review';

export const metadata = { title: 'Invitation' };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const user = await currentUser();
  const path = `/invite/${token}`;
  const s = user && (await inspectInvitation(token, user));
  if (s?.state === 'joined') redirect(`/client/projects/${s.projectId}`);
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="card w-full max-w-[440px]">
        {!user && (
          <>
            <h1>You have been invited</h1>
            <p className="text-mut mb-3">Sign in or create a client account with the email address this invitation was sent to.</p>
            <div className="row">
              <Link className="btn" href={`/sign-up?next=${encodeURIComponent(path)}`}>Create account</Link>
              <Link className="btn g" href={`/sign-in?next=${encodeURIComponent(path)}`}>Sign in</Link>
            </div>
          </>
        )}
        {s?.state === 'ready' && <><h1>You have been invited</h1><p className="text-mut mb-3">Review “{s.title}” and share feedback with your developer.</p><AcceptInvite token={token} /></>}
        {s?.state === 'invalid' && <><h1>Invitation not valid</h1><p className="text-mut mb-3">This invitation is invalid or has expired. Ask your developer for a new link.</p><Link className="btn" href="/">Go to start page</Link></>}
        {s?.state === 'wrong-account' && (
          <>
            <h1>Use a different account</h1>
            <p className="text-mut mb-3">You are signed in as {user?.email}. This invitation belongs to a client account with another email address.</p>
            <form action={async () => { 'use server'; await signOutAction(path); }}><button className="btn">Sign out and switch account</button></form>
          </>
        )}
      </div>
    </main>
  );
}
