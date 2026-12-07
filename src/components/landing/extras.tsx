'use client';
import { ArrowRight, Check } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import { demoSignInAction } from '@/app/actions/auth';
import { useAction } from '@/components/ui/toast';
import { cx } from '@/lib/utils';

const STYLES = [['Fresh', '#17613f', '#dff3e4', '#ffd84d'], ['Warm', '#b7352b', '#ffe4d9', '#ffb84a'], ['Bold', '#111111', '#ffe600', '#ff4f2e'], ['Calm', '#1f4f8f', '#dcebfa', '#7fd1c7']] as const;
/** The four prototype styles, to try out. */
export function StylePicker() {
  const [n, setN] = useState(3), [, main, soft, pop] = STYLES[n]!;
  return (
    <div className="styler">
      <svg viewBox="0 0 400 210" aria-hidden><rect width="400" height="210" rx="14" fill="#fff" /><path d="M0 14A14 14 0 0 1 14 0h372a14 14 0 0 1 14 14v106H0z" style={{ fill: main }} /><rect x="26" y="30" width="136" height="17" rx="5" fill="#fff" /><rect x="26" y="56" width="96" height="10" rx="5" fill="#fff" opacity=".6" /><rect x="26" y="80" width="72" height="24" rx="7" style={{ fill: pop }} /><rect x="236" y="20" width="138" height="82" rx="10" style={{ fill: soft }} /><circle cx="338" cy="46" r="13" style={{ fill: pop }} />{[26, 146, 266].map((x) => <rect key={x} x={x} y="138" width="108" height="50" rx="9" style={{ fill: soft }} />)}</svg>
      <div className="swatches" role="group" aria-label="Try a prototype style">{STYLES.map(([name, ...c], i) => <button key={name} className={cx('swatch', i === n && 'on')} aria-pressed={i === n} onClick={() => setN(i)}><span>{c.map((x) => <i key={x} style={{ background: x }} />)}</span>{name}</button>)}</div>
    </div>
  );
}

const SIDES = [
  ['DEVELOPER', 'For developers', 'See where every project stands', ['A dashboard with the next step of each project', 'A clarity score that shows how much is settled', 'Client changes with the marked spot and your reply', 'Ctrl K to jump to any project'], 'Open the developer demo', '/shots/developer.png'],
  ['CLIENT', 'For clients', 'Point at it instead of describing it', ['A private link, nothing to set up', 'Read the brief and click through the website', 'Circle what should change, on a phone or a computer', 'Approve when it is right'], 'See the client’s side', '/shots/client.png'],
] as const;
export function Sides({ demo }: { demo: boolean }) {
  const [n, setN] = useState(0), { run, busy } = useAction();
  const [role, , title, points, cta] = SIDES[n]!;
  return (
    <div className="sides">
      <div><div className="segs" role="group" aria-label="Choose a side">{SIDES.map(([r, label], i) => <button key={r} className={cx('seg', i === n && 'on')} aria-pressed={i === n} onClick={() => setN(i)}>{label}</button>)}</div>
        <div key={role} className="swap"><h2>{title}</h2><ul className="ticks">{points.map((p) => <li key={p}><Check size={19} aria-hidden />{p}</li>)}</ul>
          {demo && <button className="btn hi" disabled={busy} onClick={() => run<unknown>(() => demoSignInAction(role))}>{cta} <ArrowRight size={17} aria-hidden /></button>}</div></div>
      <div className="window">{SIDES.map(([r, label, , , , src], i) => <Image key={r} src={src} width={1440} height={900} sizes="(max-width: 1000px) 94vw, 860px" alt={i === n ? `Screenshot: ${label.toLowerCase()}` : ''} className={cx(i === n && 'on')} />)}</div>
    </div>
  );
}
