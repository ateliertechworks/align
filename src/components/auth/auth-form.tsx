'use client';
import { ArrowRight, LayoutDashboard, MousePointerClick } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { demoSignInAction, signInAction, signUpAction } from '@/app/actions/auth';
import { Field } from '@/components/ui/field';
import { useAction } from '@/components/ui/toast';
import type { ActionResult } from '@/types';

interface Props { mode: 'in' | 'up'; next: string; demo: { developer: string; client: string; password: string } | null }

export function AuthForm({ mode, next, demo }: Props) {
  const up = mode === 'up';
  const { run, busy } = useAction();
  const [failed, setFailed] = useState<Extract<ActionResult, { ok: false }> | null>(null);
  const errors = failed?.fieldErrors ?? {};

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const r = await run<unknown>(() => (up ? signUpAction : signInAction)(form));
    if (!r.ok) setFailed(r);
  }
  const query = next ? `?next=${encodeURIComponent(next)}` : '';

  return (
    <>
      <h1>{up ? 'Create account' : 'Sign in'}</h1>
      <p className="text-mut mb-3">{next ? 'Use the email address your invitation was sent to.' : up ? 'It takes less than a minute.' : 'Welcome back.'}</p>
      {demo && !up && !next && (
        <div className="stack gap-2.5">
          <div className="demo-pick">
            {([['DEVELOPER', 'Continue as demo developer', 'Dashboard, eleven sample projects'], ['CLIENT', 'Continue as demo client', 'Review, mark and approve']] as const).map(([role, label, note]) => (
              <button key={role} disabled={busy} aria-label={label} onClick={() => run<unknown>(() => demoSignInAction(role))}>{role === 'CLIENT' ? <MousePointerClick aria-hidden /> : <LayoutDashboard aria-hidden />}<span><b>{label}</b><small>{note}</small></span><ArrowRight size={18} aria-hidden /></button>
            ))}
          </div>
          <details className="sm rounded-xl bg-t-blue px-3 py-2"><summary>Demo email and password</summary>{demo.developer}<br />{demo.client}<br /><code>{demo.password}</code></details>
          <div className="sm text-mut mt-2 flex items-center gap-3 before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or use your own account</div>
        </div>
      )}
      <form onSubmit={submit} noValidate className="auth-card">
        <input type="hidden" name="next" value={next} />
        {up && <Field label="Name" name="name" autoComplete="name" error={errors.name} />}
        <Field label="Email" name="email" type="email" autoComplete="email" error={errors.email} />
        <Field label="Password" name="password" type="password" autoComplete={up ? 'new-password' : 'current-password'} hint={up ? 'At least 8 characters.' : undefined} error={errors.password} />
        {up && (
          <>
            <label htmlFor="role">I am a</label>
            <select id="role" name="role" defaultValue={next ? 'CLIENT' : 'DEVELOPER'}><option value="DEVELOPER">Developer</option><option value="CLIENT">Client</option></select>
          </>
        )}
        {failed && !failed.fieldErrors && failed.error && <p className="err" role="alert">{failed.error}</p>}
        <button className={"btn mt-4 w-full"} disabled={busy}>{busy ? 'Please wait…' : up ? 'Create account' : 'Sign in'}</button>
      </form>
      <p className="mt-3"><Link className="link inline-block py-2" href={(up ? '/sign-in' : '/sign-up') + query}>{up ? 'Have an account? Sign in' : 'New here? Create an account'}</Link></p>
    </>
  );
}
