'use client';
import { RotateCcw } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import table from '../../../public/art/table.jpg';

/** The illustration, with the conversation and the route on the map played over it. */
export function TableHero() {
  const [round, setRound] = useState(0);
  return (
    <div className="tabletop">
      <Image src={table} alt="A developer and a client at a table, planning a project on a hand-drawn map" sizes="100vw" preload />
      <div key={round} className="talk">
        <p className="say client">We need a <mark className="warn">modern</mark> website. <mark className="warn">ASAP!</mark></p>
        <p className="say dev">Modern like which site? And by which date?</p>
        <svg viewBox="0 0 1672 941" aria-hidden>
          <path pathLength={1} d="M428 673C500 672 540 657 592 657S660 655 694 657 750 668 781 678 840 700 880 707Q917 722 962 709C1000 708 1020 702 1052 697S1130 680 1170 673L1240 670" />
          <circle className="goal" cx="1240" cy="668" r="52" /><circle className="walker" r="15" />
        </svg>
        <p className="say both">Agreed!</p>
      </div>
      <button className="again" onClick={() => setRound((n) => n + 1)}><RotateCcw size={15} aria-hidden /> Play again</button>
    </div>
  );
}
