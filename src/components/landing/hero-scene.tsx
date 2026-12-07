'use client';
import { Check, CircleHelp, Shuffle } from 'lucide-react';
import { useRef, useState, type CSSProperties } from 'react';

const ROWS = [
  ['ok', 'A menu page', 'Confirmed', '-150px', '-120px', '-24deg'], ['ok', 'Order cakes online', 'Confirmed', '120px', '-170px', '19deg'],
  ['warn', '“Modern”', 'Like which site?', '-190px', '40px', '31deg'], ['warn', '“ASAP”', 'By which date?', '150px', '60px', '-28deg'],
  ['bad', 'Budget', 'Nobody said', '-120px', '150px', '16deg'], ['bad', 'Logo and photos', 'Nobody said', '130px', '130px', '-21deg'],
] as const;

/** Loose pieces of a message that fly together into a brief. */
export function HeroScene() {
  const [round, setRound] = useState(0), tilt = useRef<HTMLDivElement>(null);
  return (
    <div className="scene" onPointerMove={(e) => {
      const r = e.currentTarget.getBoundingClientRect(), s = tilt.current?.style;
      s?.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 12}deg`); s?.setProperty('--rx', `${((e.clientY - r.top) / r.height - 0.5) * -10}deg`);
    }} onPointerLeave={() => { tilt.current?.style.setProperty('--ry', '-7deg'); tilt.current?.style.setProperty('--rx', '4deg'); }}>
      <div ref={tilt} className="tilt" key={round}>
        <p className="bubble">We need a <mark className="warn">modern</mark> bakery website with <mark>a menu page</mark>. Customers should <mark>order cakes online</mark>. <mark className="warn">ASAP</mark> please!</p>
        <div className="sheetcard">
          <div className="row sp"><b>Bakery website</b><span className="sm">Project brief</span></div>
          <ul>{ROWS.map(([kind, text, note, x, y, r], i) => (
            <li key={text} className={kind} style={{ '--x': x, '--y': y, '--r': r, '--i': i } as CSSProperties}><i>{kind === 'ok' ? <Check size={15} /> : kind === 'warn' ? <CircleHelp size={15} /> : null}</i><span>{text}</span><em>{note}</em></li>
          ))}</ul>
        </div>
      </div>
      <button className="again" onClick={() => setRound((n) => n + 1)}><Shuffle size={15} aria-hidden /> Mix it up again</button>
    </div>
  );
}
