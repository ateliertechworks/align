'use client';
import { useState, type FormEvent } from 'react';
import { changePasswordAction, resetDemoAction, signOutAction, updateProfileAction } from '@/app/actions/auth';
import { ConfirmDialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { useAction } from '@/components/ui/toast';
import type { ActionResult, SessionUser } from '@/types';

export function SettingsForms({ user }: { user: SessionUser }) {
  const { run, busy } = useAction();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [reset, setReset] = useState(false);

  const submit = (fn: (f: FormData) => Promise<ActionResult<void>>, clear: boolean) => async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const r = await run(() => fn(new FormData(form)));
    setErrors(r.ok ? {} : (r.fieldErrors ?? {}));
    if (r.ok && clear) form.reset();
  };

  return (
    <div className="grid flex-1 gap-3.5 min-[1001px]:grid-cols-3">
      <section className="card tint bg-t-blue">
        <h2>Profile</h2>
        {user.isDemo && <p className="sm text-mut">The shared demo account cannot be edited.</p>}
        <form onSubmit={submit(updateProfileAction, false)}>
          <Field label="Name" name="name" defaultValue={user.name} required disabled={user.isDemo} error={errors.name} />
          <Field label="Email" name="email" type="email" defaultValue={user.email} required disabled={user.isDemo} error={errors.email} />
          <button className="btn mt-3" disabled={busy || user.isDemo}>Save profile</button>
        </form>
      </section>
      <section className="card tint bg-t-lav">
        <h2>Change password</h2>
        {user.isDemo && <p className="sm text-mut">The shared demo account cannot be edited.</p>}
        <form onSubmit={submit(changePasswordAction, true)}>
          <Field label="Current password" name="current" type="password" autoComplete="current-password" required disabled={user.isDemo} error={errors.current} />
          <Field label="New password" name="next" type="password" autoComplete="new-password" required minLength={8} disabled={user.isDemo} error={errors.next} />
          <button className="btn mt-3" disabled={busy || user.isDemo}>Change password</button>
        </form>
      </section>
      <section className="card tint bg-t-sand">
        <h2 className="mb-2">Account</h2>
        <p className="mb-3">Signed in as {user.email}</p>
        <div className="row">
          <button className="btn g" onClick={() => signOutAction()}>Sign out</button>
          {user.isDemo && <button className="btn g" onClick={() => setReset(true)}>Reset demo data</button>}
        </div>
      </section>
      {reset && (
        <ConfirmDialog title="Reset demo data?" confirm="Reset" busy={busy} onClose={() => setReset(false)}
          onConfirm={async () => { await run(resetDemoAction); setReset(false); }}>
          This deletes every project in the demo account and restores the sample bakery project.
        </ConfirmDialog>
      )}
    </div>
  );
}
