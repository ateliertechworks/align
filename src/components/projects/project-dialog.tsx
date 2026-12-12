'use client';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { saveProjectAction } from '@/app/actions/projects';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { useAction } from '@/components/ui/toast';
import { CATEGORIES } from '@/lib/config';
import type { ProjectInput } from '@/lib/validation';
import { enterTo } from '@/components/ui/textarea-auto';
import type { ProjectRow } from '@/services/projects';

export function ProjectDialog({ project, onClose }: { project?: ProjectRow; onClose: () => void }) {
  const router = useRouter();
  const { run, busy } = useAction();
  const [errors, setErrors] = useState<Record<string, string>>({});
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const input = Object.fromEntries(new FormData(e.currentTarget)) as unknown as ProjectInput;
    const r = await run(() => saveProjectAction(project?.id ?? null, input));
    if (!r.ok) return setErrors(r.fieldErrors ?? {});
    onClose();
    if (!project) router.push(`/projects/${r.data.projectId}/analyzer`);
  }
  return (
    <Dialog title={project ? 'Edit project' : 'New project'} onClose={onClose}>
      <form onSubmit={submit}>
        <Field label="Title *" name="title" required maxLength={120} defaultValue={project?.title} error={errors.title} />
        <label htmlFor="pd-cat">Category *</label>
        <select id="pd-cat" name="category" defaultValue={project?.category}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
        <label htmlFor="pd-desc">Short description</label>
        <textarea id="pd-desc" name="description" rows={2} maxLength={1000} defaultValue={project?.description} onKeyDown={(e) => enterTo(() => { if (!busy) e.currentTarget.form?.requestSubmit(); })(e)} />
        <Field label="Client name *" name="clientName" required maxLength={80} defaultValue={project?.clientName} error={errors.clientName} />
        <Field label="Client email *" name="clientEmail" type="email" required defaultValue={project?.clientEmail} error={errors.clientEmail}
          hint={project ? 'Changing the email removes the current client’s access.' : undefined} />
        <Field label="Client contact (optional)" name="clientContact" maxLength={120} defaultValue={project?.clientContact} error={errors.clientContact} />
        <div className="row mt-3.5">
          <button className="btn" disabled={busy}>{project ? 'Save' : 'Create project'}</button>
          <button type="button" className="btn g" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Dialog>
  );
}
