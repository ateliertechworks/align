import Link from 'next/link';
import { Banner } from '@/components/ui/banner';
import { Avatar, Empty } from '@/components/ui/basics';
import { pageUser } from '@/lib/auth/session';
import { formatDate } from '@/lib/utils';
import { listClients } from '@/services/projects';

export const metadata = { title: 'Clients' };

export default async function ClientsPage() {
  const list = await listClients(await pageUser('DEVELOPER'));
  return (
    <>
      <Banner title="Clients"><p className="text-mut">Everyone you work with.</p></Banner>
      <section className="card fill">
        {list.length ? (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>Client</th><th>Email</th><th>Projects</th><th>Active / completed</th><th>Last activity</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c.email}>
                    <td><div className="row flex-nowrap"><Avatar name={c.name} /><b>{c.name}</b></div></td><td data-l="Email">{c.email}</td><td data-l="Projects">{c.total}</td>
                    <td data-l="Active / completed">{c.active} / {c.completed}</td><td data-l="Last activity">{formatDate(c.lastActivity)}</td>
                    <td className="act"><div className="row justify-end"><Link className="btn s" href={`/projects?client=${encodeURIComponent(c.email)}${c.allArchived ? '&status=ARCHIVED' : ''}`}>View projects</Link></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty title="No clients yet">Clients are added when you create a project.</Empty>}
      </section>
    </>
  );
}
