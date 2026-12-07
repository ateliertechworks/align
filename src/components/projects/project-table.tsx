import Link from 'next/link';
import { StatusBadge } from '@/components/ui/basics';
import { formatDate } from '@/lib/utils';
import type { ProjectRow } from '@/services/projects';
import { ArchiveButton, EditProjectButton } from './project-buttons';

export function ProjectTable({ rows, manage, approval }: { rows: ProjectRow[]; manage?: boolean; approval?: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className="tbl">
        <thead><tr><th>Project</th><th>Client</th><th>Created</th><th>{approval ? 'Approved' : 'Updated'}</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id}>
              <td><b>{p.title}</b><div className="sm text-mut">{p.category}</div></td>
              <td data-l="Client">{p.clientName}</td>
              <td data-l="Created">{formatDate(p.createdAt)}</td>
              {approval ? <td data-l="Approved">{p.approval && `${formatDate(p.approval.at)} by ${p.approval.by}`}</td> : <td data-l="Updated">{formatDate(p.updatedAt)}</td>}
              <td data-l="Status"><StatusBadge status={p.status} archived={p.archived} /></td>
              <td className="act"><div className="row justify-end">
                <Link className="btn s" href={`/projects/${p.id}/analyzer`}>Open</Link>
                {manage && <><EditProjectButton project={p} /><ArchiveButton project={p} /></>}
              </div></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
