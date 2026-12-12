import type { Language } from './tamil';

/** Everything the app writes to the client, in the language the client writes in. */
interface Talk {
  /** Questions about missing information, by the English name of the item. */
  items: Record<string, string>;
  which: (a: string, b: string) => string;
  when: (word: string) => string;
  look: (words: string[]) => string;
  amount: (word: string) => string;
  rest: (word: string) => string;
  vague: (word: string) => string;
  scope: (said: string) => string;
  confirm: (text: string) => string;
  draft: { hello: (name: string) => string; intro: string; later: string; answer: string; thanks: string };
}
const quoted = (l: string[], and: string) => { const q = l.map((x) => `“${x}”`); return q.length > 1 ? `${q.slice(0, -1).join(', ')} ${and} ${q.at(-1)}` : q[0] ?? ''; };

const TALK: Record<Language, Talk> = {
  en: {
    items: {
      Budget: 'What budget range should I plan for?', Deadline: 'Is there a fixed launch date or deadline?', 'Number of pages': 'How many pages do you need, and which ones?',
      'Definition of done': 'What must be working for you to call this project finished?', 'Domain and hosting': 'Who will provide the domain and hosting?',
      'Content and branding assets': 'Who will supply the logo, text and images, and by when?', 'Preferred technology': 'Do you have a technology or platform preference?',
      'What to deliver': 'What exactly should I deliver?', 'Payment provider': 'Which payment provider and methods should be supported?',
    },
    which: (a, b) => `You wrote “${a}” and also “${b}”. Which one is right?`,
    when: (w) => `What date do you have in mind for “${w}”?`,
    look: (l) => `What ${l.length > 1 ? 'do' : 'does'} ${quoted(l, 'and')} mean for you? Is there an example you like?`,
    amount: (w) => `What amount do you have in mind for “${w}”?`,
    rest: (w) => `What else belongs to “${w}”?`,
    vague: (w) => `What does “${w}” mean for you? How would you check it?`,
    scope: (s) => `You mentioned “${s}”. Should this be part of the project now?`,
    confirm: (t) => `Can you confirm whether this is required: ${t}?`,
    draft: { hello: (n) => `Hi ${n},`, intro: 'Thanks for your request. To get started I need a few details:', later: 'Less urgent, answer when you can:', answer: 'Answer:', thanks: 'Thanks!' },
  },
  ta: {
    items: {
      Budget: 'இந்தத் திட்டத்திற்கு உங்கள் பட்ஜெட் எவ்வளவு?', Deadline: 'இது எந்தத் தேதிக்குள் முடிய வேண்டும்?', 'Number of pages': 'எத்தனை பக்கங்கள் வேண்டும்? அவை எவை?',
      'Definition of done': 'எவையெல்லாம் சரியாக வேலை செய்தால் இந்தத் திட்டம் முடிந்தது என்று சொல்வீர்கள்?', 'Domain and hosting': 'டொமைன் மற்றும் ஹோஸ்டிங்கை யார் ஏற்பாடு செய்வார்கள்?',
      'Content and branding assets': 'லோகோ, உரை, படங்களை யார் தருவார்கள்? எப்போது கிடைக்கும்?', 'Preferred technology': 'எந்தத் தொழில்நுட்பம் அல்லது platform வேண்டும் என்று விருப்பம் உள்ளதா?',
      'What to deliver': 'நான் சரியாக என்ன செய்து தர வேண்டும்?', 'Payment provider': 'எந்த பேமெண்ட் சேவை, எந்த முறைகள் (UPI, கார்டு) வேண்டும்?',
    },
    which: (a, b) => `“${a}” என்றும் “${b}” என்றும் எழுதியுள்ளீர்கள். இதில் எது சரி?`,
    when: (w) => `“${w}” என்றால் எந்தத் தேதியை நினைக்கிறீர்கள்?`,
    look: (l) => `${quoted(l, 'மற்றும்')} என்றால் உங்களுக்கு எப்படி இருக்க வேண்டும்? உங்களுக்குப் பிடித்த உதாரணம் உள்ளதா?`,
    amount: (w) => `“${w}” என்றால் எவ்வளவு தொகையை நினைக்கிறீர்கள்?`,
    rest: (w) => `“${w}” என்பதில் வேறு என்னென்ன அடங்கும்?`,
    vague: (w) => `“${w}” என்றால் உங்களுக்கு என்ன அர்த்தம்? அதை எப்படிச் சரிபார்ப்பீர்கள்?`,
    scope: (s) => `“${s}” என்று சொன்னீர்கள். இது இப்போதே இந்தத் திட்டத்தில் சேர வேண்டுமா?`,
    confirm: (t) => `இது தேவையா என்று உறுதிப்படுத்த முடியுமா: ${t}?`,
    draft: { hello: (n) => `வணக்கம் ${n},`, intro: 'உங்கள் கோரிக்கைக்கு நன்றி. தொடங்குவதற்குச் சில விவரங்கள் தேவை:', later: 'அவசரம் இல்லை, முடியும்போது பதில் சொல்லுங்கள்:', answer: 'பதில் / Answer:', thanks: 'நன்றி!' },
  },
  tanglish: {
    items: {
      Budget: 'Intha project ku unga budget evlo?', Deadline: 'Ithu entha date kulla mudikkanum?', 'Number of pages': 'Ethana pages venum? Enna enna pages?',
      'Definition of done': 'Enna ellam correct ah work aana, project mudinjathu nu solluveenga?', 'Domain and hosting': 'Domain, hosting yaar arrange pannuvanga?',
      'Content and branding assets': 'Logo, text, photos yaar tharuvanga? Eppo kidaikkum?', 'Preferred technology': 'Technology illa platform la ethavathu preference irukka?',
      'What to deliver': 'Naan exact ah enna senju tharanum?', 'Payment provider': 'Entha payment service, entha methods (UPI, card) venum?',
    },
    which: (a, b) => `“${a}” nu sonneenga, “${b}” nu kooda sonneenga. Ithula ethu correct?`,
    when: (w) => `“${w}” na entha date nu nenaikkireenga?`,
    look: (l) => `${quoted(l, 'and')} na ungalukku eppadi irukkanum? Pudicha example ethavathu irukka?`,
    amount: (w) => `“${w}” na evlo amount nenaikkireenga?`,
    rest: (w) => `“${w}” la vera enna ellam varum?`,
    vague: (w) => `“${w}” na ungalukku enna artham? Atha eppadi check pannuveenga?`,
    scope: (s) => `“${s}” nu sonneenga. Ithu ippove intha project la venuma?`,
    confirm: (t) => `Ithu venuma nu confirm panna mudiyuma: ${t}?`,
    draft: { hello: (n) => `Vanakkam ${n},`, intro: 'Unga request ku nandri. Start panna konjam details venum:', later: 'Avasaram illa, mudiyum pothu sollunga:', answer: 'Answer:', thanks: 'Nandri!' },
  },
};
export const inLanguage = (l: Language) => TALK[l];
/** Lines of the draft that are not questions. A reply is read without them. */
export const LATER_LINES = Object.values(TALK).map((t) => t.draft.later);
