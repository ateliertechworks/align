'use client';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { archiveProjectAction } from '@/app/actions/projects';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useAction } from '@/components/ui/toast';
import type { ProjectRow } from '@/services/projects';
import { ProjectDialog } from './project-dialog';

export function NewProjectButton() {
  const [open, setOpen] = useState(false);
  return <><button className="btn" onClick={() => setOpen(true)}><Plus size={16} aria-hidden /> New project</button>{open && <ProjectDialog onClose={() => setOpen(false)} />}</>;
}

export function EditProjectButton({ project, children = 'Edit' }: { project: ProjectRow; children?: string }) {
  const [open, setOpen] = useState(false);
  return <><button className="btn g s" onClick={() => setOpen(true)}>{children}</button>{open && <ProjectDialog project={project} onClose={() => setOpen(false)} />}</>;
}

export function ArchiveButton({ project }: { project: ProjectRow }) {
  const { run, busy } = useAction();
  const [ask, setAsk] = useState(false);
  const go = async () => {
    await run(() => archiveProjectAction(project.id, !project.archived));
    setAsk(false);
  };
  return (
    <>
      <button className="btn g s" disabled={busy} onClick={() => (project.archived ? go() : setAsk(true))}>{project.archived ? 'Restore' : 'Archive'}</button>
      {ask && (
        <ConfirmDialog title="Archive this project?" confirm="Archive" busy={busy} onConfirm={go} onClose={() => setAsk(false)}>
          “{project.title}” becomes read-only and the client can no longer open it. You can restore it at any time.
        </ConfirmDialog>
      )}
    </>
  );
}
