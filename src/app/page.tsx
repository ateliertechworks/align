import { ArrowDown, ArrowRight, CloudOff, Download, FileText, FolderLock, ListChecks, MessageSquareReply, MonitorSmartphone, Quote, Search, Send, Share2, ShieldCheck, Sparkles } from 'lucide-react';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Sides, StylePicker } from '@/components/landing/extras';
import { AlignField } from '@/components/landing/field';
import { HeroScene } from '@/components/landing/hero-scene';
import { Reveal } from '@/components/landing/reveal';
import { SiteHeader } from '@/components/landing/site-header';
import { Story } from '@/components/landing/story';
import { TableHero } from '@/components/landing/table-hero';
import { Workbench } from '@/components/landing/workbench';
import { InstallButton } from '@/components/pwa/install';
import { Logo } from '@/components/shared/logo';
import { ClarityRing } from '@/components/ui/basics';
import { currentUser, homeFor } from '@/lib/auth/session';
import { APP_NAME, INVITE_DAYS } from '@/lib/config';
import { demoMode } from '@/lib/env';
import desk from '../../public/art/desk.jpg';
import './site.css';

export const metadata: Metadata = { title: { absolute: `${APP_NAME}: know what your client means before you build` }, robots: { index: true } };

const VAGUE = ['modern', 'ASAP', 'user-friendly', 'simple', 'clean', 'fast', 'professional', 'nice', 'quickly', 'attractive'];
const MORE = [
  [Send, 'Email and WhatsApp', 'Send the questions from where you already talk.'], [MessageSquareReply, 'Reads the reply', 'Answers go to the right place in the brief.'], [ListChecks, 'Deliverables checklist', 'Tick off what was agreed.'],
  [FileText, 'PDF and Markdown', 'A brief you can print, sign and share.'], [MonitorSmartphone, 'Desktop and mobile review', 'Check both layouts of a live website.'], [FolderLock, 'Private client portal', 'Clients see only the projects they were invited to.'],
  [Search, 'Quick search', 'Ctrl K finds any project, client or page.'], [Share2, 'Share from Android', 'Send a chat message straight into the installed app.'], [CloudOff, 'Works offline', 'The instant check runs without a connection.'],
] as const;
const FAQ = [
  ['Does the AI make things up?', 'An item counts as confirmed only when its words are found in the client’s message. If the AI cannot back something up, it goes to Missing. You can still edit everything, and you should read it before you send it.'],
  ['What if the AI is not available?', 'Built-in rules take over and the page tells you so. The instant check on this page always uses those rules, in your browser.'],
  ['Does my client need an account?', `Yes, a free one. You send a private link that works for ${INVITE_DAYS} days, and they join with the email address you invited.`],
  ['Can I review a website I already built?', 'Yes. Paste its public address instead of making a prototype. Clients mark changes on a photo of the real page.'],
  ['How do I install it?', 'Press Install app on this page. On an iPhone, open the Share menu in Safari and choose Add to Home Screen.'],
] as const;

export default async function Home() {
  const user = await currentUser();
  if (user) redirect(homeFor(user.role));
  return (
    <div className="site">
      <SiteHeader links />
      <section className="opening">
        <div className="opening-copy">
          <h1>Know what your client means <span className="under">before you build it<svg viewBox="0 0 300 14" preserveAspectRatio="none" aria-hidden><path d="M4 10Q90 1 160 6t136-1" /></svg></span></h1>
          <div><p>{APP_NAME} turns a messy message into a clear brief, a clickable prototype and an approved website.</p>
            <div className="row"><a className="btn clay" href="#try">Try it with a message <ArrowDown size={19} aria-hidden /></a><Link className="btn g" href="/sign-up">Create free account</Link></div></div>
        </div>
        <TableHero />
      </section>
      <div className="marquee" aria-hidden><div>{[...VAGUE, ...VAGUE].map((w, i) => <span key={i}>“{w}”<i>meaning what?</i></span>)}</div></div>
      <main>
        <section className="band" id="try"><Reveal><h2>Paste a message. Watch it get clear.</h2><p className="lead">Change the text and the marks follow. Nothing leaves your browser.</p></Reveal><Reveal className="bench-frame" delay={80}><Workbench heading="h3" /></Reveal></section>
        <section className="site-hero">
          <AlignField />
          <Reveal className="hero-copy"><h2>Loose words fall into place</h2><p>Every phrase lands where it belongs: confirmed, unclear, or never mentioned. You see the gaps before they cost you a week.</p>
            <ul className="facts"><li><Quote size={17} aria-hidden />Every fact has a quote</li><li><Download size={17} aria-hidden />Installs from the browser</li><li><CloudOff size={17} aria-hidden />Instant check works offline</li></ul></Reveal>
          <Reveal plain><HeroScene /></Reveal>
        </section>
        <section className="band how" id="how"><Reveal><h2>From loose message to approved website</h2></Reveal><Story /></section>
        <section className="band" id="features">
          <Reveal><h2>Everything between “hi, we need a website” and “approved”</h2></Reveal>
          <div className="tiles">
            <Reveal className="tile t-quote"><h3>Proof beside every claim</h3><p>Point at an item and see the words it came from.</p><div className="proof" aria-hidden><p>“…and it must <mark>launch by 15 March</mark>.”</p><svg viewBox="0 0 80 60"><path pathLength={1} d="M4 6c40 0 24 46 72 46" /></svg><p className="to"><b>Deadline</b> 15 March</p></div></Reveal>
            <Reveal className="tile t-ring" delay={80}><h3>A clarity score</h3><p>See how much is settled before you quote a price.</p><div className="rings" aria-hidden><ClarityRing value={38} size={84} /><ArrowRight /><ClarityRing value={100} size={120} /></div></Reveal>
            <Reveal className="tile t-style"><h3>A prototype in four styles</h3><p>Pick one. Your client sees it as a real, clickable site.</p><StylePicker /></Reveal>
            <Reveal className="tile t-gap" delay={80}><ShieldCheck size={34} aria-hidden /><h3>It never fills a gap silently</h3><p>No invented pages, prices or dates. What is undecided stays visible as undecided, in the brief and in the prototype.</p><ul aria-hidden>{['Price', 'Opening hours', 'Photos'].map((t) => <li key={t}>{t}<b>To be confirmed</b></li>)}</ul></Reveal>
          </div>
          <Reveal><ul className="more">{MORE.map(([Icon, t, d]) => <li key={t}><Icon size={22} aria-hidden /><div><h3>{t}</h3><p>{d}</p></div></li>)}</ul></Reveal>
        </section>
        <section className="deskshot"><Image src={desk} alt="A laptop on a desk showing a project in Align: request, requirements, questions and prototype side by side" sizes="100vw" /><Reveal><h2>The whole project on one board</h2><p>Request, requirements, questions and prototype, side by side.</p></Reveal></section>
        <section className="band night" id="demo"><Sides demo={demoMode()} /></section>
        <section className="band faq" id="questions"><h2>Questions, answered</h2><div>{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>
        <section className="band finale"><AlignField /><Sparkles size={34} aria-hidden /><h2>Your next project can start clear</h2><p>Install {APP_NAME} on your phone or laptop, or start in the browser.</p><div className="row"><Link className="btn hi big" href="/sign-up">Create free account</Link><InstallButton big /></div></section>
      </main>
      <footer className="site-foot"><Logo /><nav className="row" aria-label="Footer"><Link href="/try">Instant check</Link><a href="#how">How it works</a><a href="#features">Features</a><Link href="/sign-in">Sign in</Link><Link href="/sign-up">Create account</Link></nav></footer>
    </div>
  );
}
