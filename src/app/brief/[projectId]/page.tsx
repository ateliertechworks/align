import { LogoMark } from '@/components/shared/logo';
import { PrintBar } from '@/components/shared/print-bar';
import { orNotFound, pageUser } from '@/lib/auth/session';
import { APP_NAME, BRIEF_LABEL, TBC } from '@/lib/config';
import { formatDate, lines } from '@/lib/utils';
import { getProject } from '@/services/repo';
import { signatureOf } from '@/services/scope';
import { BRIEF_KEYS } from '@/types';

export const metadata = { title: 'Project brief' };

/** The brief as a sheet of paper: to print, or to save as a PDF and send to the client. */
export default async function BriefPage({ params }: { params: Promise<{ projectId: string }> }) {
  const user = await pageUser('DEVELOPER');
  const p = await orNotFound(getProject((await params).projectId, user, 'DEVELOPER'));
  const { signed, changed } = signatureOf(p);
  return (
    <main className="mx-auto max-w-[820px] p-4 print:p-0">
      <PrintBar back={`/projects/${p.id}/analyzer`} />
      <article className="card p-6 min-[700px]:p-12 print:border-0 print:p-0 print:shadow-none">
        <div className="row sp mb-6 border-b-2 border-ink pb-5"><div><h1>{p.title}</h1><p className="text-mut">Project brief for {p.clientName}, prepared by {p.developerName}. {formatDate(p.updatedAt)}</p></div><LogoMark size={44} /></div>
        {p.originalRequest && <section className="mb-5"><h2>Original request</h2><p className="quote whitespace-pre-wrap">{p.originalRequest}</p></section>}
        {BRIEF_KEYS.map((k) => (
          <section key={k} className="mb-5 break-inside-avoid"><h2>{BRIEF_LABEL[k]}</h2>
            {lines(p.brief[k]).length ? <ul className={k === 'overview' ? '' : 'list-disc pl-5'}>{lines(p.brief[k]).map((l, i) => <li key={i}>{l}</li>)}</ul> : k === 'unresolved' ? <p>None.</p> : <p><span className="badge b-warn">{TBC}</span></p>}</section>
        ))}
        {p.questions.length > 0 && <section className="mb-5"><h2>Questions still open</h2><ol className="list-decimal pl-5">{p.questions.map((q) => <li key={q.id}>{q.english ?? q.question}</li>)}</ol></section>}
        <div className="mt-14 grid grid-cols-2 gap-10 break-inside-avoid">{[p.clientName, p.developerName].map((n, i) => <p key={i} className="border-t border-ink pt-2">{n}<span className="sm text-mut block">Signature and date</span></p>)}</div>
        {signed && <p className="sm text-mut mt-4">{changed ? `Changed since version ${signed.version}, which ${signed.signedBy} signed in ${APP_NAME} on ${formatDate(signed.signedAt)}. Not signed yet.` : `Signed in ${APP_NAME} by ${signed.signedBy} on ${formatDate(signed.signedAt)} as version ${signed.version}.`}</p>}
      </article>
    </main>
  );
}
