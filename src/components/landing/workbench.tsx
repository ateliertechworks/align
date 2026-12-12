'use client';
import { ArrowRight } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { CopyButton } from '@/components/shared/copy-button';
import { validateAnalysis } from '@/lib/ai/evidence';
import { ruleAnalysis } from '@/lib/ai/rules';
import { segments } from '@/lib/analysis/highlight';
import { byPriority, priorityOf } from '@/lib/analysis/priority';
import { REQUEST_MAX } from '@/lib/config';
import { draft } from '@/lib/draft-store';
import { cx, key, uniqueBy } from '@/lib/utils';

const SAMPLES = [
  ['Bakery', 'Hi! We need a modern website for our bakery. It should have a home page, a menu page and a contact page. Customers must be able to order cakes online with a payment system. Make it user-friendly. Please finish ASAP.'],
  ['Gym', 'Looking for a simple site for my gym with a class timetable and a contact form. Members should be able to book classes online. I will send the logo and photos. Can you do it quickly?'],
  ['Portfolio', 'I am a photographer and I want a clean portfolio with a gallery and an about page. No blog. My budget is $800 and it must launch by 15 March.'],
] as const;

/** Reads the message as it is typed. Runs entirely in this browser. */
export function Workbench({ heading: Heading = 'h2' }: { heading?: 'h2' | 'h3' }) {
  const router = useRouter();
  const [text, setText] = useState<string>(SAMPLES[0][1]);
  const late = useDeferredValue(text);
  useEffect(() => {
    // Text shared from another app (installed app > share), or typed here before.
    const q = new URLSearchParams(location.search), shared = [q.get('title'), q.get('text')].filter(Boolean).join('\n').slice(0, REQUEST_MAX);
    const saved = shared || draft.read();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only value, read once after hydration
    if (saved) setText(saved);
    if (shared) history.replaceState(null, '', location.pathname);
  }, []);
  const { parts, missing, count, questions } = useMemo(() => {
    const a = validateAnalysis(ruleAnalysis(late), late), empty = late.trim().length < 8;
    const marks = [...a.confirmed.map((x, i) => ({ id: `c${i}`, kind: 'CONFIRMED' as const, evidence: x.evidence })), ...a.unclear.map((x, i) => ({ id: `u${i}`, kind: 'UNCLEAR' as const, evidence: x.evidence }))];
    return {
      parts: segments(late, marks), missing: empty ? [] : a.missing, count: { ok: a.confirmed.length, warn: a.unclear.length, bad: empty ? 0 : a.missing.length },
      questions: empty ? [] : byPriority(uniqueBy([...a.unclear, ...a.missing].map((x) => ({ question: x.question, priority: priorityOf(`${x.text} ${a.english[x.question] ?? x.question}`) })), (q) => key(q.question))),
    };
  }, [late]);

  return (
    <div className="bench">
      <section className="paper" aria-label="Client message">
        <div className="row sp"><Heading>The client’s message</Heading>
          <div className="row gap-1.5">{SAMPLES.map(([name, sample]) => <button key={name} className={cx('chip', text === sample && 'on')} aria-pressed={text === sample} onClick={() => setText(sample)}>{name}</button>)}
            <button className="chip" onClick={() => { setText(''); draft.clear(); document.getElementById('message')?.focus(); }}>Clear</button></div>
        </div>
        <div className="marker">
          <div className="marker-back" aria-hidden>{(late === text ? parts : [{ text, id: null, kind: null }]).map((s, i) => (s.kind ? <mark key={i} className={s.kind === 'UNCLEAR' ? 'warn' : 'ok'}>{s.text}</mark> : <span key={i}>{s.text}</span>))}{'\n '}</div>
          <textarea id="message" aria-label="Paste a client message" placeholder="Paste or type a message from a client" spellCheck={false} maxLength={REQUEST_MAX} value={text} onChange={(e) => { setText(e.target.value); draft.write(e.target.value); }} />
        </div>
        {missing.length > 0 && <div className="blanks"><p>Never mentioned</p><ul>{missing.map((m) => <li key={m.text}><span>{m.text}</span><i /></li>)}</ul></div>}
      </section>
      <section className="ask" aria-label="Result">
        <dl className="tally" aria-live="polite">
          <div className="ok"><dd>{count.ok}</dd><dt>confirmed</dt></div><div className="warn"><dd>{count.warn}</dd><dt>unclear</dt></div><div className="bad"><dd>{count.bad}</dd><dt>missing</dt></div>
        </dl>
        <div className="row sp"><Heading>Ask before you build</Heading><CopyButton text={() => questions.map((q, i) => `${i + 1}. ${q.question}`).join('\n')}>Copy</CopyButton></div>
        {questions.length ? <ol>{questions.slice(0, 5).map((q) => <li key={q.question}>{q.question}</li>)}</ol> : <p className="text-mut">{text.trim().length < 8 ? 'Questions appear here as you type.' : 'Nothing left to ask.'}</p>}
        {questions.length > 5 && <p className="sm text-mut">and {questions.length - 5} more</p>}
        <button className="btn mt-auto w-full" disabled={text.trim().length < 8} onClick={() => { draft.write(text); router.push('/sign-up'); }}>Turn this into a brief <ArrowRight size={17} aria-hidden /></button>
        <p className="sm text-mut">This instant check runs in your browser and sends nothing. Your workspace adds AI for deeper reading.</p>
      </section>
    </div>
  );
}
