import { Check, MousePointer2 } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { Reveal } from './reveal';

const at = (i: number) => ({ '--i': i }) as CSSProperties;
const Paste = () => (
  <div className="art-paste"><p>Hi! We need a <mark className="warn" style={at(1)}>simple</mark> site for our gym with <mark style={at(2)}>a class timetable</mark> and <mark style={at(3)}>a contact form</mark>. Can you do it <mark className="warn" style={at(4)}>quickly</mark>?</p>
    <div className="legend"><span><i className="ok" />Confirmed</span><span><i className="warn" />Unclear</span><span><i className="bad" />Missing</span></div></div>
);
const Ask = () => (
  <ul className="art-ask">{[['high', 'What budget range should I plan for?', '$1,500'], ['high', 'What date do you have in mind for “quickly”?', '1 March'], ['medium', 'What does “simple” mean for you?', 'Three pages, big photos']].map(([p, q, a], i) => (
    <li key={q} style={at(i)}><div className="row flex-nowrap"><span className={`prio ${p}`}>{p}</span><span>{q}</span></div><b>{a}</b></li>
  ))}</ul>
);
const Brief = () => (
  <div className="art-brief"><h4>Pulse Gym</h4>{[['Pages', 'Home, timetable, contact'], ['Budget', '$1,500'], ['Deadline', '1 March']].map(([k, v], i) => <p key={k} style={at(i)}><Check size={17} /><span>{k}</span><b>{v}</b></p>)}
    <p className="tbc" style={at(3)}><i /><span>Hosting</span><b>To be confirmed</b></p></div>
);
const Site = () => (
  <svg className="art-site" viewBox="0 0 480 320">
    <rect width="480" height="320" rx="16" fill="#fff" /><path d="M0 34h480" stroke="#e6d8bf" strokeWidth="2" /><circle cx="20" cy="17" r="5" fill="#ff8d6b" /><circle cx="37" cy="17" r="5" fill="#ffd84d" /><circle cx="54" cy="17" r="5" fill="#b5532b" />
    <g className="blk" style={at(0)}><path d="M0 35h480v130H0z" fill="#1f4f8f" /><rect x="30" y="66" width="170" height="20" rx="5" fill="#fff" /><rect x="30" y="96" width="120" height="12" rx="5" fill="#a9c8ea" /></g>
    <rect className="blk" style={at(1)} x="30" y="122" width="86" height="28" rx="8" fill="#7fd1c7" />
    <g className="blk" style={at(2)}><rect x="282" y="54" width="168" height="94" rx="10" fill="#dcebfa" /><circle cx="402" cy="84" r="15" fill="#ffd84d" /><path d="M282 124q42-42 84-14t84-16v44a10 10 0 0 1-10 10H292a10 10 0 0 1-10-10z" fill="#5b8fc9" /></g>
    {[30, 174, 318].map((x, i) => <g key={x} className="blk" style={at(3 + i)}><rect x={x} y="186" width="132" height="62" rx="10" fill="#dcebfa" /><rect x={x} y="260" width="80" height="10" rx="5" fill="#1f4f8f" /><rect x={x} y="279" width="112" height="8" rx="4" fill="#dccbb0" /></g>)}
  </svg>
);
const Approve = () => (
  <div className="art-mark"><svg viewBox="0 0 480 300"><rect width="480" height="300" rx="16" fill="#fff" /><path d="M0 16A16 16 0 0 1 16 0h448a16 16 0 0 1 16 16v154H0z" fill="#1f4f8f" /><rect x="40" y="38" width="190" height="22" rx="6" fill="#fff" /><rect x="40" y="72" width="130" height="12" rx="5" fill="#a9c8ea" /><rect x="40" y="106" width="96" height="32" rx="9" fill="#7fd1c7" />
    {[40, 180, 320].map((x) => <rect key={x} x={x} y="196" width="120" height="70" rx="10" fill="#dcebfa" />)}
    <path className="draw" pathLength={1} d="M150 94c-44-14-126-6-128 28s62 40 92 34 62-34 24-60" fill="none" stroke="#e5484d" strokeWidth="6" strokeLinecap="round" /></svg>
    <MousePointer2 className="cursor" size={28} fill="#232a2c" color="#fff" /><p className="note">Make this button bigger</p><b className="stamp">Approved</b></div>
);

const STEPS: [string, string, string[], ReactNode][] = [
  ['Paste the message', 'A chat, an email or meeting notes. Every phrase is marked in the client’s own words.', ['AI reading, with a rule-based backup', 'Vague words such as “modern” and “ASAP” are caught', 'What nobody mentioned is listed too'], <Paste key="p" />],
  ['Send the questions', 'What changes price, time and scope comes first. Send them by email or WhatsApp.', ['High, medium and low priority', 'The message to your client is written for you', 'Paste the reply and the answers fill themselves in'], <Ask key="a" />],
  ['Agree on the brief', 'One page both sides can read. Open points say “To be confirmed”.', ['Every section can be edited', 'Deliverables checklist with progress', 'Save as PDF with signature lines, or as Markdown'], <Brief key="b" />],
  ['Show a prototype', 'One click turns the brief into a clickable website. It contains only what the brief says.', ['Four visual styles', 'Desktop and mobile view', 'Or connect the real website you deployed'], <Site key="s" />],
  ['Get it approved', 'Your client opens a private link, circles what should change and approves the result.', ['Each change comes with a marked photo', 'Jump straight to the page it belongs to', 'Approval is stored with name and date'], <Approve key="v" />],
];
export const Story = () => (
  <ol className="story">{STEPS.map(([title, text, points, art], i) => (
    <li key={title} style={at(i)}><div><span className="num">{i + 1}</span><h3>{title}</h3><p>{text}</p><ul>{points.map((p) => <li key={p}><Check size={18} aria-hidden />{p}</li>)}</ul></div>
      <Reveal plain className="stage"><div aria-hidden>{art}</div></Reveal></li>
  ))}</ol>
);
