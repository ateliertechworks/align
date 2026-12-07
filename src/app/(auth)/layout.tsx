import type { ReactNode } from 'react';
import { APP_NAME } from '@/lib/config';

const BOXES = [
  ['linear-gradient(120deg,#b9eed6,#fff)', '100%', 'Clear brief', 'Confirmed, unclear and missing, with evidence'],
  ['linear-gradient(120deg,#ffd9a0,#fff)', '82%', 'Live review', 'Your client marks changes right on the site'],
  ['linear-gradient(120deg,#dccbfa,#fff)', '64%', 'Final approval', 'One click, saved with date'],
] as const;

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth">
      <div className="hero">
        <p className="text-[26px] font-bold min-[821px]:text-[30px]">{APP_NAME}</p>
        <p>Fewer misunderstandings between developers and clients.</p>
        <div className="hb">
          {BOXES.map(([background, width, title, text]) => (
            <div key={title} style={{ background, width }}><b>{title}</b><br /><small className="opacity-75">{text}</small></div>
          ))}
        </div>
      </div>
      <main className="form"><div>{children}</div></main>
    </div>
  );
}
