import { prototypePath, type Prototype, type PrototypeStyle } from './spec';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const TBC = '<span class="tbc">To be confirmed</span>';
const times = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('');

const SANS = "system-ui,-apple-system,'Segoe UI',sans-serif", SERIF = "Georgia,'Times New Roman',serif";
/** ground, ink, main colour, text on it, soft field, accent, headline font, corner radius */
const STYLES: Record<PrototypeStyle, [string, string, string, string, string, string, string, number]> = {
  fresh: ['#ffffff', '#10261c', '#17613f', '#ffffff', '#dff3e4', '#ffd84d', SANS, 18],
  warm: ['#ffffff', '#331310', '#b7352b', '#ffffff', '#ffe4d9', '#ffb84a', SERIF, 10],
  bold: ['#ffffff', '#111111', '#111111', '#ffffff', '#ffe600', '#ff4f2e', SANS, 0],
  calm: ['#ffffff', '#10243f', '#1f4f8f', '#ffffff', '#dcebfa', '#7fd1c7', SERIF, 24],
};

/** A drawn stand-in for a photo. Clearly a placeholder, never a picture pretending to be the client's. */
function art(seed: number, label = 'Your photo here') {
  const x = 60 + ((seed * 97) % 240), y = 60 + ((seed * 53) % 70), r = 34 + ((seed * 31) % 34);
  return `<div class="art" role="img" aria-label="${label}"><svg viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="400" height="260" fill="var(--soft)"/><circle cx="${x}" cy="${y}" r="${r}" fill="var(--accent)"/><path d="M0 ${190 - (seed % 3) * 18}Q90 ${110 + (seed % 4) * 12} 190 180T400 150V260H0Z" fill="var(--main)" opacity=".55"/><path d="M0 225Q120 ${165 + (seed % 5) * 8} 240 215T400 200V260H0Z" fill="var(--main)"/></svg><span>${label}</span></div>`;
}
const cards = (n: number, title: string, price = false) => `<div class="cards">${times(n, (i) => `<article>${art(i + 2)}<h3>${title} ${i + 1}</h3><p>${price ? `Price ${TBC}` : `Text ${TBC}`}</p></article>`)}</div>`;
const field = (label: string, type = 'text') => `<label>${label}${type === 'area' ? '<textarea rows="4"></textarea>' : `<input type="${type}">`}</label>`;
const button = (label: string) => `<button type="button" class="btn">${label}</button>`;

export function renderPrototype(p: Prototype, pageId: string): string | null {
  const current = p.pages.find((x) => x.id === pageId);
  if (!current) return null;
  const has = (f: string) => p.features.includes(f), to = (id: string) => esc(prototypePath(p.token, id));
  const orderable = has('order') ? `<p class="buy">${button('Add to order')}</p>` : '';
  const items = (n: number) => `<ul class="list">${times(n, (i) => `<li>${art(i + 1, 'Photo')}<div><h3>Item ${i + 1}</h3><p>Description ${TBC}</p></div><div class="end"><p>Price ${TBC}</p>${orderable}</div></li>`)}</ul>`;
  const checkout = has('pay') ? `<section class="field"><div class="two"><div><h2>Checkout</h2><p>Payment provider and methods: ${TBC}</p></div><div class="sum"><p><span>Your order</span><span>2 items</span></p><p><b>Total</b>${TBC}</p>${button('Go to payment')}</div></div></section>` : '';
  const contact = `<section class="two"><div><h2>Get in touch</h2><p>Address ${TBC}</p><p>Phone ${TBC}</p><p>Opening hours ${TBC}</p>${has('map') ? art(7, 'Map and directions') : ''}</div>${has('form') || !has('map') ? `<form>${field('Name')}${field('Email', 'email')}${field('Message', 'area')}${button('Send message')}</form>` : ''}</section>`;

  const bodies: Record<string, () => string> = {
    about: () => `<section class="two"><div><h2>Our story</h2><p>The text for this page comes from you. ${TBC}</p><p>Who we are, what we do and why it matters.</p></div>${art(4)}</section>`,
    services: () => `<section>${cards(3, 'Service')}</section>`,
    menu: () => `<section>${items(5)}</section>${checkout}`,
    shop: () => `<section>${cards(6, 'Product', true)}</section>${checkout}`,
    gallery: () => `<section><div class="mosaic">${times(7, (i) => art(i + 1))}</div></section>`,
    booking: () => `<section class="two"><div><h2>Choose a time</h2><div class="slots">${times(8, (i) => `<button type="button">${9 + i}:00</button>`)}</div><p>Sample times. Real availability ${TBC}</p></div><form>${field('Name')}${field('Email', 'email')}${field('Date', 'date')}${button('Request booking')}</form></section>`,
    pricing: () => `<section>${cards(3, 'Plan', true)}</section>`,
    events: () => `<section><ul class="list">${times(4, (i) => `<li><div class="date">${i + 1}</div><div><h3>Event ${i + 1}</h3><p>Date and place ${TBC}</p></div></li>`)}</ul></section>`,
    blog: () => `<section>${cards(3, 'Article')}</section>`,
    faq: () => `<section>${times(4, (i) => `<details${i ? '' : ' open'}><summary>Question ${i + 1}</summary><p>Answer ${TBC}</p></details>`)}</section>`,
    contact: () => contact,
  };
  const next = ['shop', 'menu', 'booking', 'services', 'contact', 'about'].map((id) => p.pages.find((x) => x.id === id)).find(Boolean);
  const action = next && ({ shop: 'Visit the shop', menu: 'See the menu', booking: 'Book now', contact: 'Get in touch' } as Record<string, string>)[next.id];
  const others = p.pages.filter((x) => x.id !== 'home' && x.id !== 'contact').slice(0, 3);
  const home = () => `<section class="hero"><div><h1>${esc(p.name)}</h1><p>${p.line ? esc(p.line) : `Opening line ${TBC}`}</p>${next ? `<a class="btn" href="${to(next.id)}">${action ?? next.label}</a>` : ''}</div>${art(3)}</section>
    ${others.length ? `<section><div class="cards n${others.length}">${others.map((x, i) => `<a class="card" href="${to(x.id)}">${art(i + 5)}<h3>${x.label}</h3><p>Short introduction ${TBC}</p></a>`).join('')}</div></section>` : ''}
    ${has('reviews') ? `<section class="field"><h2>What customers say</h2><p>Real customer quotes go here. ${TBC}</p></section>` : ''}
    ${p.open.length ? `<section class="open"><h2>Still to be decided</h2><p>These details are not settled yet, so this prototype does not guess them.</p><ul>${p.open.map((o) => `<li>${esc(o)}</li>`).join('')}</ul></section>` : ''}`;
  const main = pageId === 'home' ? home() : `<section class="head"><h1>${current.label}</h1></section>${bodies[pageId]?.() ?? ''}`;
  const extra = `${has('search') ? '<input type="search" placeholder="Search" aria-label="Search">' : ''}${has('login') ? '<button type="button" class="login">Log in</button>' : ''}`;

  const [bg, ink, mainColour, on, soft, accent, font, r] = STYLES[p.style];
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${esc(current.label)} | ${esc(p.name)}</title><style>
:root{--bg:${bg};--ink:${ink};--main:${mainColour};--on:${on};--soft:${soft};--accent:${accent};--r:${r}px;--head:${font}}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 ${SANS};overflow-wrap:break-word}
header,section,footer{padding:32px max(24px,calc(50% - 560px))}header{display:flex;flex-wrap:wrap;align-items:center;gap:10px 24px;padding-block:18px}header>a{font:700 21px/1.2 var(--head);color:inherit;text-decoration:none;margin-right:auto}
nav{display:flex;flex-wrap:wrap;gap:4px 20px}nav a{color:inherit;text-decoration:none;padding:6px 0;border-bottom:3px solid transparent}nav a[aria-current]{border-color:var(--main);font-weight:600}
header input{width:150px}.login{border:2px solid var(--ink);background:none;color:inherit;border-radius:var(--r);padding:7px 14px;font:inherit}
h1,h2,h3{font-family:var(--head);line-height:1.12;margin:0 0 12px;text-wrap:balance}h1{font-size:clamp(36px,5.5vw,66px);letter-spacing:-.02em}h2{font-size:30px}h3{font-size:20px;margin:14px 0 4px}p{margin:0 0 12px}
.hero{background:var(--main);color:var(--on);display:grid;grid-template-columns:1.1fr 1fr;gap:40px;align-items:center;padding-block:56px}.hero p{font-size:20px}.hero .art{min-height:340px}
.btn{display:inline-block;background:var(--main);color:var(--on);border:0;border-radius:var(--r);padding:13px 24px;font:600 16px/1.3 ${SANS};text-decoration:none}.hero .btn{background:var(--accent);color:#111;margin-top:8px}
.head{background:var(--soft);padding-block:48px}.head h1{margin:0}.field{background:var(--soft)}
.art{position:relative;overflow:hidden;border-radius:var(--r);min-height:190px;background:var(--soft)}.art svg{position:absolute;inset:0;width:100%;height:100%}.art span{position:absolute;left:10px;bottom:10px;background:#fff;color:#222;border-radius:99px;font:13px/1 ${SANS};padding:6px 10px}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:28px}.cards.n1,.cards.n2{grid-template-columns:repeat(2,1fr)}.n1 .card{grid-column:1/-1;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr auto auto 1fr;column-gap:40px}.n1 .art{grid-row:1/-1;min-height:260px}.n1 h3{grid-row:2;font-size:30px}.n1 p{grid-row:3}.card{color:inherit;text-decoration:none}.two{display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:start}.two>.art{min-height:340px}
.list{list-style:none;margin:0;padding:0}.list li{display:grid;grid-template-columns:130px 1fr auto;gap:22px;align-items:center;padding:16px 0;border-bottom:1px solid color-mix(in srgb,var(--ink) 18%,transparent)}.list .art{min-height:96px}.list h3{margin-top:0}.list p{margin:0}.buy{margin-top:8px!important}.end{text-align:right}.buy .btn{padding:9px 16px;font-size:15px}.date{font:700 40px/1 var(--head);color:var(--main)}
.mosaic{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}.mosaic .art:first-child{grid-column:span 2;grid-row:span 2}
form,.sum{display:grid;gap:14px}.sum{background:var(--bg);color:var(--ink);border-radius:var(--r);padding:24px}.sum p{display:flex;justify-content:space-between;margin:0}label{display:grid;gap:4px;font-weight:600}input,textarea{font:16px/1.4 ${SANS};padding:11px 12px;border:1px solid #767676;border-radius:min(var(--r),10px);width:100%;background:#fff;color:#111}
.slots{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px}.slots button{font:inherit;padding:11px 4px;border:2px solid var(--main);background:none;color:inherit;border-radius:min(var(--r),12px)}details{border-bottom:1px solid #999;padding:14px 0}summary{font-weight:600;font-size:19px}
.tbc{display:inline-block;background:#fff0b3;color:#5c4300;border:1px dashed #a37a00;border-radius:6px;font:600 13px/1.3 ${SANS};padding:3px 8px;white-space:nowrap}
.open ul{columns:2;column-gap:40px;padding-left:20px}.open li{break-inside:avoid;margin-bottom:6px}footer{background:var(--ink);color:#fff;font-size:15px}footer p{margin:0}
@media(max-width:700px){header,section,footer{padding-inline:20px}.hero,.two{grid-template-columns:1fr;gap:24px}.hero{padding-block:36px}.hero .art{min-height:230px}.cards,.cards.n1,.cards.n2{grid-template-columns:1fr}.n1 .card{display:block}.mosaic{grid-template-columns:1fr 1fr}.list li{grid-template-columns:84px 1fr;gap:6px 14px}.list li .end{grid-column:2;text-align:left}.list .art span{display:none}.open ul{columns:1}}
</style></head><body><header><a href="${to('home')}">${esc(p.name)}</a><nav>${p.pages.length > 1 ? p.pages.map((x) => `<a href="${to(x.id)}"${x.id === pageId ? ' aria-current="page"' : ''}>${x.label}</a>`).join('') : ''}</nav>${extra}</header><main>${main}</main>
${has('newsletter') ? `<section class="field"><h2>Newsletter</h2><form>${field('Email', 'email')}${button('Subscribe')}</form></section>` : ''}<footer><p>Sample prototype made from the project brief. Colours and style ${TBC}</p></footer><script src="/review.js" defer></script></body></html>`;
}
