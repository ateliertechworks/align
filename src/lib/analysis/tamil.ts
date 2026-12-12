/**
 * Tamil, and Tamil typed with English letters (Tanglish).
 * Every word of a clause gets an English meaning from a word list. The English rules for wishes, limits, amounts and dates
 * then read that meaning, while quotes are always cut from the client's own text. Plain code, so it also runs in the browser.
 */
export type Language = 'en' | 'ta' | 'tanglish';

type Kind =
  | 'noun' | 'role' | 'adj' | 'vague' | 'unit' | 'when' | 'money' | 'num'
  | 'verb' | 'do' | 'can' | 'want' | 'reject' | 'without' | 'have' | 'none' | 'maybe' | 'wish'
  | 'prep' | 'and' | 'but' | 'ask' | 'me' | 'you' | 'our' | 'skip' | 'fix';
/** How a Tamil verb ends says who does it, and whether it is a wish, a possibility or an order. */
export type Mode = 'want' | 'can' | 'order' | 'I' | 'we' | 'not' | 'ask' | 'bare';
export interface Token {
  src: string; start: number; end: number;
  /** The English meaning. The word itself when it is English, a name, or not in the list. */
  en: string; kind: Kind; mode?: Mode;
  /** Case endings: "for", "on", "of", "from", "within", "and". */
  case?: string;
  /** A Tamil word that is not in the list. */
  unknown?: boolean;
  /** The word is Tamil, in either script. */
  tamil: boolean;
}

/** English | kind | Tamil stems | Tamil stems in English letters (regular expressions) */
const WORDS: [string, Kind, string, string][] = [
  // What gets built
  ['website', 'noun', 'வலைத்தளம் வலைத்தளத்த வலைதளம் வலைதளத்த இணையதளம் இணையதளத்த இணையத்தளம் இணையத்தளத்த வெப்சைட் வெப்சைட்ட வெப்சைட்டு', 'inaiyathalam|valaithalam'],
  ['app', 'noun', 'செயலி ஆப் ஆப்ப ஆப்பு', 'seyali'],
  ['page', 'noun', 'பக்கம் பக்கத்த பக்க பேஜ்', 'pakkam|pakkatha?'],
  ['pages', 'noun', 'பக்கங்கள் பக்கங்க', 'pakkangal'],
  ['home page', 'noun', 'முகப்புப்பக்கம்', 'mugappu'], ['home', 'noun', 'முகப்பு முகப்புப் ஹோம்', ''],
  ['contact', 'noun', 'தொடர்பு தொடர்புப் தொடர்புக் காண்டாக்ட்', 'thodarbu'],
  ['form', 'noun', 'படிவம் படிவத்த படிவமு ஃபார்ம்', 'padivam'],
  ['menu', 'noun', 'மெனு மெனுவ', ''], ['gallery', 'noun', 'கேலரி காலரி', ''], ['blog', 'noun', 'வலைப்பூ பிளாக் ப்ளாக்', 'valaipoo'],
  ['online shop', 'noun', 'ஆன்லைன்கடை', ''], ['online', 'adj', 'ஆன்லைன் ஆன்லைனி ஆன்லைன்ல இணையவழி', 'onlinela'],
  ['payment', 'noun', 'பேமெண்ட் பேமென்ட்', ''], ['fees', 'noun', 'கட்டணம் கட்டணத்த', 'kattanam'], ['order', 'noun', 'ஆர்டர்', ''], ['delivery', 'noun', 'டெலிவரி', ''],
  ['booking', 'noun', 'முன்பதிவு புக்கிங்', 'munpathivu|munpadhivu'], ['search', 'noun', 'தேடல்', 'thedal'],
  ['price', 'noun', 'விலை விலைப்', 'vilai|velai(?=y)|vela'], ['price list', 'noun', 'விலைப்பட்டியல்', ''], ['list', 'noun', 'பட்டியல்', 'pattiyal'],
  ['map', 'noun', 'வரைபடம் வரைபடத்த மேப்', ''], ['logo', 'noun', 'லோகோ லோகோவ சின்னம்', ''],
  ['photos', 'noun', 'படங்கள் படங்க புகைப்படங்கள் புகைப்படங்க போட்டோ போட்டோக்க போட்டோஸ்', 'padangal|photova'], ['photo', 'noun', 'படம் படத்த புகைப்படம் புகைப்படத்த', 'padam'],
  ['videos', 'noun', 'வீடியோ வீடியோக்க காணொளி', ''], ['text', 'noun', 'உரை எழுத்து வாசகம்', ''], ['content', 'noun', 'உள்ளடக்கம் உள்ளடக்கத்த கன்டென்ட்', ''],
  ['design', 'noun', 'வடிவமைப்பு டிசைன்', 'vadivamaippu'], ['news', 'noun', 'செய்தி செய்திக செய்திகள்', 'seithi\\w*|seidhi\\w*'], ['details', 'noun', 'விவரம் விவரங்க விவரங்கள் தகவல் தகவல்க', 'vivaram|vibaram|thagaval'],
  ['reviews', 'noun', 'விமர்சனம் விமர்சனங்க கருத்துக்க', 'vimarsanam'], ['number', 'noun', 'எண் நம்பர்', ''], ['address', 'noun', 'முகவரி', 'mugavari'], ['notification', 'noun', 'அறிவிப்பு', 'arivippu'],
  ['domain', 'noun', 'டொமைன் டொமைனை', ''], ['hosting', 'noun', 'ஹோஸ்டிங்', ''], ['login', 'noun', 'உள்நுழைவு லாகின்', ''], ['register', 'noun', 'பதிவு', 'pathivu|padhivu'],
  ['report', 'noun', 'அறிக்கை ரிப்போர்ட்', 'arikkai'], ['attendance', 'noun', 'வருகைப்பதிவு', ''], ['fees', 'noun', 'ஃபீஸ் பீஸ்', ''], ['exam', 'noun', 'தேர்வு', 'thervu'], ['results', 'noun', 'முடிவுகள்', 'mudivugal'],
  ['time', 'noun', 'நேரம் நேரத்த', 'neram'], ['opening hours', 'noun', 'திறக்கும்நேரம்', ''], ['Tamil', 'noun', 'தமிழ் தமிழி', 'thamizh|thamil'], ['English', 'noun', 'ஆங்கிலம் ஆங்கிலத்த இங்கிலீஷ்', 'aangilam'], ['language', 'noun', 'மொழி மொழிக', 'mozhi|moli'],
  // Who and where
  ['bakery', 'noun', 'பேக்கரி', ''], ['shop', 'noun', 'கடை கடைக்', 'kadai'], ['textile shop', 'noun', 'ஜவுளிக்கடை துணிக்கடை', 'thunikadai|thunikkadai|javulikadai'], ['jewellery shop', 'noun', 'நகைக்கடை', 'nagaikadai|nagaikkadai'], ['grocery shop', 'noun', 'மளிகைக்கடை', 'maligaikadai|maligai'],
  ['sweets', 'noun', 'இனிப்பு இனிப்புக', 'inippu'], ['school', 'noun', 'பள்ளி பள்ளிக்கூடம் பள்ளிக்கூடத்த', 'palli|pallikoodam'], ['college', 'noun', 'கல்லூரி', 'kalloori'], ['hospital', 'noun', 'மருத்துவமனை', 'maruthuvamanai'], ['clinic', 'noun', 'கிளினிக்', ''],
  ['restaurant', 'noun', 'உணவகம் உணவகத்த ஹோட்டல்', 'unavagam'], ['temple', 'noun', 'கோவில் கோயில்', 'kovil|koil'], ['company', 'noun', 'நிறுவனம் நிறுவனத்த கம்பெனி', 'niruvanam'], ['house', 'noun', 'வீடு வீட்ட', 'veedu|veetu'], ['village', 'noun', 'கிராமம் கிராமத்த', 'gramam|graamam'],
  ['wedding', 'noun', 'திருமணம் திருமணத்த கல்யாணம் கல்யாணத்த திருமண', 'kalyanam|kalyana|thirumanam|thirumana'], ['farm', 'noun', 'பண்ணை', 'pannai'], ['tailoring', 'noun', 'தையல்', 'thaiyal'], ['association', 'noun', 'சங்கம் சங்கத்த', 'sangam'],
  ['food', 'noun', 'உணவு சாப்பாடு', 'saapadu|sapadu|unavu'], ['cake', 'noun', 'கேக்', ''], ['clothes', 'noun', 'துணி துணிக ஆடை', 'thuni'], ['products', 'noun', 'பொருள் பொருட்க பொருட்கள்', 'porul|porutkal'], ['flowers', 'noun', 'பூ பூக்க', 'pookal|pookkal'], ['vegetables', 'noun', 'காய்கறி காய்கறிக', 'kaaikari|kaikari'], ['books', 'noun', 'புத்தகம் புத்தகங்க', 'puthagam'], ['events', 'noun', 'நிகழ்ச்சி நிகழ்ச்சிக நிகழ்வு நிகழ்வுக', 'nigalchi|nigazhchi'], ['classes', 'noun', 'வகுப்பு வகுப்புக', 'vaguppu'], ['donation', 'noun', 'நன்கொடை', 'nankodai'], ['messages', 'noun', 'மெசேஜ்', ''],
  // English words in Tamil letters
  ['catering', 'noun', 'கேட்டரிங்', ''], ['mobile', 'noun', 'மொபைல்', ''], ['service', 'noun', 'சர்வீஸ் சேவை', 'sevai'], ['phone', 'noun', 'போன் ஃபோன் தொலைபேசி', ''], ['button', 'noun', 'பட்டன் பொத்தான்', ''], ['WhatsApp', 'noun', 'வாட்ஸ்அப் வாட்சப் வாட்ஸப்', ''], ['Instagram', 'noun', 'இன்ஸ்டாகிராம் இன்ஸ்டா', ''], ['Facebook', 'noun', 'பேஸ்புக் ஃபேஸ்புக்', ''], ['YouTube', 'noun', 'யூடியூப்', ''], ['Google', 'noun', 'கூகுள் கூகிள்', ''],
  ['animation', 'noun', 'அனிமேஷன்', ''], ['Android', 'noun', 'ஆண்ட்ராய்டு ஆண்ட்ராய்ட்', ''], ['iPhone', 'noun', 'ஐபோன்', ''], ['iOS', 'noun', 'ஐஓஎஸ்', ''], ['cart', 'noun', 'கார்ட்', ''], ['checkout', 'noun', 'செக்அவுட்', ''], ['store', 'noun', 'ஸ்டோர்', ''], ['office', 'noun', 'ஆபிஸ் அலுவலகம் அலுவலகத்த', 'aluvalagam'], ['gym', 'noun', 'ஜிம்', ''], ['salon', 'noun', 'சலூன் பார்லர்', ''], ['banner', 'noun', 'பேனர்', ''], ['slider', 'noun', 'ஸ்லைடர்', ''], ['chat', 'noun', 'சாட்', ''], ['UPI', 'noun', 'யுபிஐ', ''], ['email', 'noun', 'ஈமெயில் மின்னஞ்சல்', 'minnanjal'], ['ticket', 'noun', 'டிக்கெட்', ''], ['tour', 'noun', 'டூர் சுற்றுலா', ''], ['package', 'noun', 'பேக்கேஜ்', ''], ['offer', 'noun', 'ஆஃபர் சலுகை', ''], ['profile', 'noun', 'ப்ரொஃபைல்', ''],
  ['colour', 'noun', 'நிறம் நிறத்த வண்ணம் கலர்', 'niram|vannam'], ['measurements', 'noun', 'அளவு', ''], ['status', 'noun', 'நிலை ஸ்டேட்டஸ்', 'nilai'], ['timetable', 'noun', 'அட்டவணை', 'attavanai'], ['festival', 'noun', 'திருவிழா திருவிழாவு', 'thiruvizha'], ['travel', 'noun', 'பயணம்', 'payanam'], ['articles', 'noun', 'கட்டுரை', 'katturai'], ['farmers', 'role', 'விவசாயி', 'vivasayi\\w*'], ['doctors', 'role', 'மருத்துவர் டாக்டர்', 'maruthuvar\\w*'], ['drivers', 'role', 'டிரைவர் ஓட்டுநர்', ''], ['admin', 'role', 'அட்மின்', ''], ['person', 'role', 'பையன் நபர்', 'paiyan'], ['children', 'role', 'குழந்தை', 'kuzhandhai\\w*|kulanthai\\w*'],
  ['separate', 'adj', 'தனி தனியா தனியாக', 'thani|thaniya'], ['free', 'adj', 'இலவச', 'ilavasa'], ['each', 'adj', 'ஒவ்வொரு', 'ovvoru'], ['above', 'adj', 'மேல் மேலே', 'mela|mele'], ['below', 'adj', 'கீழே', 'keezha|keela'],
  ['customers', 'role', 'வாடிக்கையாளர் வாடிக்கையாள', 'vadikkaiyalar\\w*|vaadikkaiyaalar\\w*'], ['people', 'role', 'மக்கள் மக்க', 'makkal|aalunga'], ['students', 'role', 'மாணவர் மாணவ மாணவிய', 'maanavar\\w*|manavar\\w*|pasanga'], ['parents', 'role', 'பெற்றோர் பெற்றோ', 'petror\\w*|parentsnga'], ['patients', 'role', 'நோயாளி நோயாளிக', 'noyaali\\w*'], ['members', 'role', 'உறுப்பினர்', 'uruppinar\\w*'], ['staff', 'role', 'ஊழியர் பணியாளர்', 'ooliyar\\w*'], ['teachers', 'role', 'ஆசிரியர்', 'aasiriyar\\w*'], ['guests', 'role', 'விருந்தினர்', 'virunthinar\\w*'], ['users', 'role', 'பயனர் பயனாளர்', 'payanar\\w*'],
  // Describing words
  ['new', 'adj', 'புதிய புது புதுசா', 'pudhu|puthu|pudhiya|puthiya|pudhusa|puthusa'], ['big', 'adj', 'பெரிய பெரிசா', 'periya|perusa'], ['small', 'adj', 'சிறிய சின்ன', 'chinna|siriya'], ['all', 'skip', 'எல்லா எல்லாம் அனைத்து இரண்டும் ரெண்டும் எல்லாவற்றையும்', 'ella|ellam|ellaam|ellathaiyum|ellame|rendum'], ['now', 'skip', 'இப்போ இப்போது இப்போதைக்கு', 'ippo|ippothu|ippodhu|ipo|ippothaikku|ippodhaikku'], ['only', 'adj', 'மட்டும் மட்டுமே', 'mattum|matum|mattume'], ['many', 'adj', 'நிறைய பல', 'niraya|neraya'], ['old', 'adj', 'பழைய', 'pazhaya|palaya'], ['daily', 'adj', 'தினமும் தினசரி', 'dhinamum|thinamum|dinamum'], ['today', 'adj', 'இன்று', 'innaiku|inniku'],
  // Vague words
  ['beautiful', 'vague', 'அழகா அழகான அழகாக அழகு', 'azhaga|azhagana|azhagaa|alaga|alagana|azhagu|alagu'], ['nice', 'vague', 'நல்ல நல்லா நன்றாக நல்லாக', 'nalla|nallaa|nallah|nanna'], ['simple', 'vague', 'எளிய எளிமையான எளிமையாக எளிமையா சிம்பிள் சிம்பிளா சிம்பிளாக', 'elimaiya\\w*|eliya'], ['easy', 'vague', 'எளிதாக எளிதான சுலபமாக சுலபமா சுலபமான ஈஸியா', 'sulabama\\w*|easya|easyah'], ['modern', 'vague', 'நவீன நவீனமான நவீனமாக மாடர்ன் மாடர்னா மாடர்னாக', 'naveena|modernna|modernah?'], ['fast', 'vague', 'வேகமாக வேகமான வேகமா', 'vegama\\w*|vaegama\\w*|fasta'],
  ['attractive', 'vague', 'கவர்ச்சியான கவர்ச்சியாக', 'kavarchiya\\w*'], ['cool', 'vague', 'சூப்பரா சூப்பராக', 'semma|semmaya|supera|superah|super|gethu|gethaa?|mass|massa|kalakkala'], ['unique', 'vague', 'வித்தியாசமா வித்தியாசமான வித்தியாசமாக', 'vithiyasama\\w*|vidhyasama\\w*'],
  ['quickly', 'vague', 'சீக்கிரம் சீக்கிரமா சீக்கிரமாக விரைவாக விரைவில்', 'seekiram\\w*|seekram\\w*|sikiram\\w*|seekrama|viraiva\\w*|viraivil|quicka|quickah'], ['immediately', 'vague', 'உடனே உடனடியாக உடனடியா', 'udane|odane|udanadiya\\w*|udanae'], ['urgent', 'vague', 'அவசரம் அவசரமாக அவசரமா', 'avasaram\\w*|avasarama\\w*|urgenta|urgentah'],
  ['cheap', 'vague', 'மலிவான மலிவாக', 'malivu|maliva\\w*|cheapa|cheapah'], ['low', 'vague', 'குறைந்த குறைவான குறைவாக குறைவா கம்மி கம்மியா கம்மியான', 'kammi|kammiya\\w*|kuraintha|koranja'], ['professional', 'vague', 'தொழில்முறை', ''],
  // Time, money, numbers
  ['days', 'unit', 'நாள் நாட்க நாட்கள் நாளை', 'naal|naalu?la|naatkal|naatkalil'], ['weeks', 'unit', 'வாரம் வாரத்த வாரங்க', 'vaaram|varam|vaara|vaaratha?|varatha?'], ['months', 'unit', 'மாதம் மாதத்த மாதங்க மாசம் மாசத்த', 'maasam|masam|maasatha?|masatha?|maadham|maatham|matham'], ['year', 'unit', 'வருடம் வருடத்த ஆண்டு', 'varusham|varudam'],
  ['next', 'when', 'அடுத்த', 'adutha'], ['this', 'when', 'இந்த', 'indha|intha'], ['few', 'when', 'சில கொஞ்ச கொஞ்சம்', 'sila|konjam|konja'],
  ['january', 'when', 'ஜனவரி', ''], ['february', 'when', 'பிப்ரவரி', ''], ['march', 'when', 'மார்ச் மார்ச்ச', ''], ['april', 'when', 'ஏப்ரல்', ''], ['may', 'when', 'மே', ''], ['june', 'when', 'ஜூன்', ''], ['july', 'when', 'ஜூலை', ''], ['august', 'when', 'ஆகஸ்ட் ஆகஸ்ட்ட', ''], ['september', 'when', 'செப்டம்பர்', ''], ['october', 'when', 'அக்டோபர்', ''], ['november', 'when', 'நவம்பர்', ''], ['december', 'when', 'டிசம்பர்', ''],
  ['pongal', 'when', 'பொங்கல்', 'pongal'], ['diwali', 'when', 'தீபாவளி', 'deepavali|diwali|dheepavali'], ['new year', 'when', 'புத்தாண்டு', 'puthandu'],
  ['thousand', 'money', 'ஆயிரம் ஆயிரத்த', 'aa?yiram|aa?iram|aa?yiratha?'], ['lakh', 'money', 'லட்சம் லட்சத்த இலட்சம்', 'latcham|laksham|lacham|lakhs?'], ['rupees', 'money', 'ரூபாய் ரூபா ரூ', 'roo?ba|roo?bai|rupa|rooba|roova|ruva|rupees|rs'], ['budget', 'money', 'பட்ஜெட் பட்ஜெட்ட செலவு', 'selavu'],
  ['one', 'num', 'ஒரு ஒன்று ஒண்ணு', 'oru|onnu|ondru'], ['two', 'num', 'இரண்டு ரெண்டு இரு', 'rendu|irandu|randu'], ['three', 'num', 'மூன்று மூணு', 'moonu|munu|moondru'], ['four', 'num', 'நான்கு நாலு', 'naalu|nalu|naangu'], ['five', 'num', 'ஐந்து அஞ்சு', 'anju|anji|ainthu'], ['six', 'num', 'ஆறு', 'aaru'], ['seven', 'num', 'ஏழு', 'ezhu|yezhu'], ['eight', 'num', 'எட்டு', 'ettu'], ['ten', 'num', 'பத்து', 'pathu|paththu'],
  ['15', 'num', 'பதினைந்து', 'pathinanju'], ['20', 'num', 'இருபது இருபதா', 'irubathu|iruvathu|irupathu'], ['25', 'num', 'இருபத்தைந்து', 'irubathanju'], ['30', 'num', 'முப்பது', 'muppathu|mupathu'], ['40', 'num', 'நாற்பது', 'naapathu|narpathu'], ['50', 'num', 'ஐம்பது', 'aimbathu|ambathu|ampathu'],
  // Asking for something, or not
  ['need', 'want', 'வேண்டும் வேணும் தேவை தேவைப்படுகிறது போதும் வேண்டியது', 'venum|vendum|venu|vennum|veanum|veenum|thevai|thevaipaduthu|thevapaduthu|pothum|podhum|podum'],
  ['not needed', 'reject', 'வேண்டாம் வேணாம் வேண்டா கூடாது தேவையில்லை தேவையில்ல தேவையில்லாத', 'vendam|vendaam|venam|venaam|venda|vaenam|koodathu|kudathu|koodadhu|koodaathu|thevaiyilla\\w*|thevailla\\w*|thevaiyillai'],
  ['without', 'without', 'இல்லாமல் இல்லாம இல்லாத', 'illama|illaama|illamal|illaamal|illatha'],
  ['not there', 'none', 'இல்லை இல்ல கிடையாது', 'illa|illai|ille|illae|kidaiyathu|kedaiyathu'],
  ['ready', 'have', 'இருக்கு இருக்கிறது இருக்கின்றன உள்ளது உள்ளன இருக்குது தயார்', 'irukku|iruku|irukkirathu|irukkudhu|irukkuthu|ullathu|ulladhu'],
  ['need', 'want', 'இருக்கணும் இருக்கனும்', 'irukkanum|irukanum|irukkonum|irukkanu|irukkanam|irukkavendum'],
  ['can', 'can', 'முடியும் முடியணும் முடியனும்', 'mudiyum|mudiyanum|mudiyonum'], ['can you', 'wish', 'முடியுமா தருவீர்களா செய்வீர்களா பண்ணுவீங்களா தருவீங்களா', 'mudiyuma|mudiyumaa|pannuveengala|tharuveengala|pannuvingala|tharuvingala|mudikka mudiyuma'],
  ['maybe', 'maybe', 'ஒருவேளை', 'oruvela|oruvelai'], ['if possible', 'maybe', 'முடிந்தால் முடிஞ்சா', 'mudinja|mudincha|mudinjaa|mudinthal|mudindhal'], ['later', 'maybe', 'எதிர்காலத்தில்', 'ethirkaalathula|pinnadi'], ['considering', 'maybe', 'யோசிக்கிறோம் யோசிக்கிறேன் யோசிச்சிட்டு', 'yosi\\w*|yosichittu'],
  ['not sure', 'maybe', 'தெரியவில்லை தெரியல தெரியலை தெரியாது', 'theriyala|theriyalai|theriyavillai|theriyathu|theriyadhu|teriyala|therila|theriyale'],
  // Little words
  ['for', 'prep', 'க்கு கு க்காக காக', 'ku|kku|ukku|kaaga|kaga|kagha'], ['on', 'prep', 'ல இல் ில் யில் லே', 'la|le|ila|lae'], ['of', 'prep', 'ோட யோட உடைய', 'oda|odaya|udaya|udaiya'], ['from', 'prep', 'லிருந்து இருந்து', 'irundhu|irunthu|lerndhu|lendhu'], ['within', 'prep', 'க்குள் க்குள்ள உள்ளே குள்', 'kulla|ukkulla|kullae|ulla|kula|kkulla'], ['before', 'prep', 'முன் முன்னாடி முன்பு முன்னால் முன்னர்', 'munnadi|munadi|munnaadi|munnala|munbu|munnal'], ['up to', 'prep', 'வரை வரைக்கும்', 'varaikkum|varaikum|varai|vara'], ['with', 'prep', 'உடன் கூட', 'kooda|udan'], ['about', 'prep', 'பற்றி பத்தி', 'pathi|patri'],
  ['and', 'and', 'மற்றும் அப்புறம் உம் யும் வும் அத்துடன்', 'matrum|apram|appuram|aprom|aparam|um|yum'], ['yes', 'skip', 'ஆமாம் ஆமா ஆம்', 'aama|aamaa|aamam|amaam'], ['but', 'but', 'ஆனால் ஆனா', 'aana|aanaal|aanal|anaal|aanaa'],
  ['', 'skip', 'வேண்டுமா வேணுமா வேண்டாமா தேவையா', 'venuma+|vendumaa?|vendama+|venamaa?|thevaiya|thevaiyaa'],
  ['how much', 'ask', 'எவ்வளவு எவ்ளோ எத்தனை', 'evlo|evalo|evvalavu|evlovu|ethana|ethanai|yevlo'], ['when', 'ask', 'எப்போது எப்போ', 'eppo|eppodhu|yeppo'], ['how', 'ask', 'எப்படி', 'epdi|eppadi|yepdi'], ['what', 'ask', 'என்ன என்னென்ன', 'enna'], ['who', 'ask', 'யார்', 'yaar|yaaru|yar'], ['which', 'ask', 'எது எந்த எவை', 'ethu|edhu|entha|endha|yentha'], ['any', 'skip', 'ஏதாவது', 'ethavathu|edhavadhu|ethachum|edhachum'],
  ['I', 'me', 'நான் நா', 'naan|nan'], ['we', 'me', 'நாங்கள் நாங்க நாம்', 'naanga|nanga|naangal|nangal|naama|nama'], ['you', 'you', 'நீங்கள் நீங்க நீங்களே', 'neenga|ninga|neengal|neengale|neengalae'],
  ['our', 'our', 'எங்கள் எங்க எங்களது எங்களுடைய எங்களோட நம்ம எங்களுக்கு எங்களுக்', 'enga|engal|engaloda|engaludaiya|engalukku|engaluku|engaludaya|namma|nammaloda|namakku'], ['my', 'our', 'என் என்னுடைய என்னோட எனக்கு', 'en|ennoda|ennudaiya|enakku|yenakku|yennoda'],
  ['', 'skip', 'இருக்க இருக்கும் இருந்தால் இருந்தா அதற்கு எங்களிடம் என்னிடம் எங்ககிட்ட கண்டிப்பாக கண்டிப்பா கண்டிப்பாய் இன்னும் எதுவும் அது இது அந்த என்று அன்று னு நு தான் தான என வணக்கம் நன்றி சார் ங்க மாதிரி போல போன்ற ஐ யை வை ஆக ஆன அதில் அதுல இதில் இதுல என்பது', 'idhu|ithu|adhu|athu|andha|antha|nu|nnu|dhaan|thaan|dhan|than|vanakkam|nandri|anna|akka|thambi|bro|sir|madam|nga|maari|mathiri|maadhiri|madhiri|maathiri|ah|aa|aana|adhula|athula|idhula|ithula|ok|okay|sari|seri|da|romba|rombha|rumba|konjam|appo|kandippa|kandipa|kandippaga|engakitta|engalidam|ennakitta|irundha|iruntha|irundhal|innum|edhuvum|ethuvum|pola|irukka|irukkum|inga|anga|hi|hello|pa|ma'],
];
/** Verb stems. Their ending is read separately. */
const VERBS: [string, string, string][] = [
  ['do', 'ஆக ஆகு பண்ண பண்ணு பண்ணி பண்ணிக் பண்ணித் செய்ய செய் செய்து செஞ்சு செய்யு செய்யப்பட', 'aag|aagi?d|aayid|aak|pann|seyy|sei|seiy|senj|seith|pan(?=anum|unga|ren|rom|ra|dra)'],
  ['add', 'சேர்க்க சேர் போட போடு போட்டு வைக்க வை வெக்க வைத்து', 'pod|pott|serk|serkk|sekk|vekk|vaikk|vech|vach'], ['show', 'காட்ட காட்டு காண்பிக்க காண்பி', 'kaatt|kaat|kaamik|kaamikk|kaanbikk'], ['see', 'பார்க்க பாக்க பார் தெரிய தெரிஞ்சுக்க', 'paakk|paak|parkk|paarkk|paarkk|pakk|theriy|therinjukk?|therinjik'],
  ['buy', 'வாங்க வாங்கு', 'vaang|vang'], ['sell', 'விற்க விக்க விற்பனை', 'vikk|virk|vik'], ['send', 'அனுப்ப அனுப்பு அனுப்பி', 'anupp|anup'], ['give', 'தர தரு தருகி தந்து கொடுக்க கொடு கொடுத்து குடு குடுக்க', 'thar|tharu|thanth|kudu|kodu|kudukk|kodukk|kuduk|koduk|kuduth'],
  ['write', 'எழுத எழுது எழுதி', 'ezhuth|eluth|ezhudh|eludh'], ['talk', 'பேச பேசு', 'pes'], ['run', 'நடத்த நடத்து', 'nadath|nadathu?r'], ['like', 'பிடிக்க பிடித்த', 'pudikk|pudik|pidikk'], ['finish', 'தயாராக முடிக்க முடி முடிச்சு முடித்து முடிய', 'mudikk|mudik|mudich|mudiy'], ['search', 'தேட தேடு', 'thed|thaed'], ['take', 'எடுக்க எடு எடுத்து', 'edukk|eduk|eduth'], ['ask', 'கேட்க கேக்க கேளு', 'kekk|ketk|kaekk'], ['get', 'வர வரு கிடைக்க வந்து', 'var|varu|vandh|kedaikk|kidaikk'],
  ['handle', 'பார்த்துக் பாத்துக் பார்த்துக்கொள்ள பார்த்துக்கொள்', 'paathu?k|pathu?k|paarthu?k|paathukk|paththukk'], ['launch', 'தொடங்க தொடங்கு ஆரம்பிக்க ஆரம்பி', 'aarambik|arambik|aarambi|thodang'], ['create', 'உருவாக்க உருவாக்கு உருவாக்கி', 'uruvaakk|uruvakk'], ['pay', 'செலுத்த செலுத்து கட்ட', 'katt|seluth'], ['change', 'மாற்ற மாத்த மாற்று', 'maatth?|maathth?|maath'], ['read', 'படிக்க படி', 'padikk|padik'], ['choose', 'தேர்ந்தெடுக்க', 'therntheduk\\w*'], ['download', 'பதிவிறக்க', ''], ['use', 'பயன்படுத்த பயன்படுத்து', 'payanpaduth'], ['know', 'அறிய', 'ariy'], ['say', 'சொல்ல சொல் சொன்ன', 'soll|sonn'], ['think', 'நினைக்க நினை', 'nenaikk|ninaikk'], ['work', 'வேலை இயங்க', 'velai|iyang'],
];
const ENDINGS: [Mode, string, string][] = [
  ['want', 'ணும் னும் ணுமா', 'anum|onum|anam|anumnu|ka venum|anu'], ['can', 'லாம் லாமே', 'alam|alaam|laam|lam'], ['ask', 'லாமா வீங்களா வீர்களா', 'alama|alaama|lama|uveengala|veengala'],
  ['not', 'ாதீங்க ாதீர்கள் ாமல் ாம ாது வேண்டாம்', 'athinga|adhinga|aadhinga|aathinga|ama|aama|amal|athu|atheenga|adheenga'],
  ['order', 'ுங்கள் ுங்க ங்கள் ங்க க்கொள்ளுங்கள் க்கோங்க கொள்ளுங்கள் கோங்க ீங்க வும் யவும் ோங்க', 'unga|nga|ungal|ngal|onga|ikonga|konga|ikunga|kunga|inga|ukonga|kkonga|avum|ikollungal'],
  ['we', 'றோம் ுவோம் வோம் ிறோம் ுறோம் கிறோம் ப்போம் ுகிறோம் ிடுவோம் ோம் க்கொள்கிறோம் க்கொள்வோம் க்குறோம் கொள்கிறோம்', 'rom|urom|uvom|vom|om|irom|krom|ppom|poom|kirom|duvom|iduvom|uvoam|ukkurom|kkurom|ikkirom|kurom|uromo'], ['I', 'றேன் ுவேன் வேன் ிறேன் ுறேன் கிறேன் ப்பேன் ுகிறேன் ிடுவேன் ேன் க்கொள்கிறேன் க்குறேன்', 'ren|uren|uven|ven|en|iren|kren|ppen|kiren|duven|iduven|kkuren|kuren|ikkiren'],
  ['bare', ' ினால் ினா ால் ா கிறது ுகிறது ு ி ும் ுது ுற ிற கிற', '|a|u|i|inaa?|unaa?|thaa?|aa?lum|ikiraa?|kira|kirathu|kka|ka|kanum|um|itu|ittu|uthu|udhu|ura|ra|ikira|ira|dra|ikka|ikku|ukka|kura|achu|al|uvanga|uvaanga|kireenga|ireenga|eenga'],
];
/** Case endings of nouns: what "ku", "la", "oda" and "um" mean. */
const CASES: [string, string, string][] = [
  ['for', 'க்கு ுக்கு கு ிற்கு ற்கு க்காக ுக்காக ிற்காக ிக்கு', 'ku|kku|ukku|kaaga|ukkaga|kkaga|uku'], ['on', 'ில் யில் வில் ல ுல ிலே ிலேயே யிலேயே ிலும் யிலும் யில விலும் ின்ல', 'la|ula|le|ila|laye|layum|yila|lae'],
  ['of', 'ின் யின் வின் ோட யோட ுடைய யுடைய வோட', 'oda|yoda|odaya|voda'], ['from', 'ிலிருந்து யிலிருந்து லிருந்து விலிருந்து', 'larundhu|lerndhu|lirundhu|lendhu|larunthu'], ['within', 'க்குள் ுக்குள் ிற்குள் க்குள்ள ுக்குள்ள க்குள்ளே ுக்குள்ளே', 'kulla|ukulla|ukkulla|kkulla|lakulla'],
  ['and', 'ும் யும் வும் ையும் யையும் வையும்', 'um|yum|vum|aiyum|umey|ume'], ['', ' ை யை வை ா யா வா ாக யாக வாக ான யான வான ம் ப் க் ச் த்', '|a|ah|ai|aa|aana|ana|aaga|nga|ya|yai|s'],
];
/** English words people glue Tamil endings to: "websitela", "shopku". Other words need a space or a hyphen. */
const GLUED = 'website|site|app|page|shop|store|gallery|menu|form|blog|logo|photo|video|budget|customer|user|member|student|parent|patient|bakery|online|mobile|phone|contact|home|order|payment|booking|product|design|cake|dress|gym|salon|school|hotel|restaurant|clinic|office|company|domain|hosting|content|login|admin|staff|whatsapp|instagram|facebook|email|price|list|class|course|offer|week|month|day|date|time|doctor|teacher|driver|guest';
/** English words that only look like a Tamil word or like an English word with a Tamil ending. Found by reading a whole English dictionary. */
const NOT_TAMIL = /^(apples?|formula[es]?|pods?|var)$/i;
/** Latin words that only look Tamil. */
const ENGLISH_U = /^(menu|you|thru|guru|flu|tofu|haiku|tiramisu|sudoku|bayou|caribou)$/;
const LOOKS_TAMIL = /aa|zh|ii|uu|kk|nj(?!i)|dh|tth|[^aeiou\W]u$|(anga|inga|unga|ulla|athu|uthu|iya|ukku)$/;

const E = '(?![\\p{L}\\p{M}\\p{N}])', B = '(?<![\\p{L}\\p{M}\\p{N}])';
/** Expressions that mean something else than their words. */
const PHRASES: [RegExp, string, Kind][] = ([
  ['(?:irundh?a|iruntha|irundhaa|irundhal)\\s+(?:nalla|nallaa|nallah|nalladhu|nallathu|better|super)(?:\\s+(?:irukkum|irukum|dhaan|than))?', 'would be nice', 'maybe'],
  ['இருந்தால?்?\\s+(?:நல்லா|நன்றாக|நல்லது|நல்லாக)(?:\\s+இருக்கும்)?', 'would be nice', 'maybe'],
  ['thevai\\s+ill\\w*', 'not needed', 'reject'], ['தேவை\\s+(?:இல்லை|இல்ல)', 'not needed', 'reject'],
  ['(?:apram|appuram|aprom|aparam|piragu|later)(?=\\s+(?:[^\\s,.]+\\s+){0,3}?[^\\s,.]*(?:laam|lam|(?<=[a-z])kalam)(?![a-z]))', 'later', 'maybe'],
  ['(?:அப்புறம்|பிறகு|பின்னர்|பின்னாடி)(?=\\s+(?:[^\\s,.]+\\s+){0,3}?[^\\s,.]*லாம்)', 'later', 'maybe'],
  ['(?:mudivu|mudiva|decide|confirm|final)\\s+(?:pannala|pannalai|seyyala|pannavillai|aagala|agala|illa)', 'not decided', 'maybe'],
  ['முடிவு\\s+(?:செய்யவில்லை|பண்ணல|பண்ணலை|செய்யல|ஆகல|எடுக்கவில்லை)', 'not decided', 'maybe'],
  ['(?:evlo|evalo|evvalavu)\\s+seekira\\w*\\s+(?:mudiyum\\w*|mudiyumo)(?:\\s+avlo\\s+seekira\\w*)?', 'as soon as possible', 'vague'], ['எவ்வளவு\\s+சீக்கிரம்\\s+முடியுமோ(?:\\s+அவ்வளவு\\s+சீக்கிரம்)?', 'as soon as possible', 'vague'],
  ['(?:mudinja|mudincha)\\s+(?:alavu|varaikkum|alavukku)\\s+seekira\\w*', 'as soon as possible', 'vague'], ['முடிந்தவரை\\s+(?:சீக்கிரம்|விரைவாக|சீக்கிரமாக)', 'as soon as possible', 'vague'],
  ['(?:sila|konja|konjam)\\s+(?:naal|naalla|naatkal|naatkalil|naalula)', 'a few days', 'vague'], ['(?:sila|konja)\\s+(?:vaaram|varam|vaarathula|varathula|vaarathil|weeks?)', 'a few weeks', 'vague'], ['(?:sila|konja)\\s+(?:maasam|masam|maasathula|maadham|months?)', 'a few months', 'vague'],
  ['(?:சில|கொஞ்ச)\\s+(?:நாட்களில்|நாட்கள்|நாளில்|நாள்ல|நாள்)', 'a few days', 'vague'], ['சில\\s+(?:வாரங்களில்|வாரங்கள்|வாரத்தில்)', 'a few weeks', 'vague'], ['சில\\s+(?:மாதங்களில்|மாதங்கள்|மாதத்தில்)', 'a few months', 'vague'],
  ['(?:sila|konja|konjam)\\s+pages?', 'a few pages', 'vague'],
  ['பணம்\\s+(?:செலுத்த|செலுத்தும்|கட்ட)', 'pay', 'verb'], ['panam\\s+(?:katta|kattura|seluththa|selutha)', 'pay', 'verb'],
  ['திறக்கும்\\s+நேரம்', 'opening hours', 'noun'], ['thirakkura\\s+neram', 'opening hours', 'noun'],
  ['konja\\w*\\s+(?:mela|jasthi|extra|adhigama)\\s+\\S+\\s+(?:ok|okay|paravala|paravayilla)', 'flexible', 'vague'], ['கொஞ்சம்\\s+(?:அதிகம்|மேலே|கூட)\\s+\\S+\\s+(?:பரவாயில்லை|ஓகே)', 'flexible', 'vague'],
  ['user[- ]friendly(?:\\s*-?\\s*(?:a|ah|aa))?', 'user-friendly', 'vague'], ['eye[- ]catching', 'eye-catching', 'vague'], ['as soon as possible|asap', 'ASAP', 'vague'],
] as [string, string, Kind][]).map(([re, en, kind]) => [new RegExp(`${B}(?:${re})${E}`, 'iuy'), en, kind]);

/** All of them at once: most words start no expression, so one quick look saves trying each. */
const ANY_PHRASE = new RegExp(PHRASES.map(([re]) => re.source).join('|'), 'iuy');

const ENGLISH_VAGUE = /^(modern|fast|quick|quickly|simple|professional|secure|clean|easy|intuitive|nice|attractive|beautiful|premium|affordable|soon|urgent|sleek|trendy|robust|scalable|stylish|elegant|minimal|classy|fancy|cool|unique|powerful|cheap|flexible|reasonable|immediately|fun|cozy|neat|rich|grand|flexible)$/i;
const ENGLISH_ROLE = /^(customers?|users?|members?|visitors?|drivers?|staffs?|admins?|boys?|kids|children|people|guests?|patients?|students?|parents?|teachers?|employees|buyers|sellers|doctors?|owners?|players|readers|clients?)$/i;
const ENGLISH_WHEN = /^(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec|monday|tuesday|wednesday|thursday|friday|saturday|sunday|christmas|diwali|pongal|onam|eid|next|deadline|launch)$/i;
const ENGLISH_MAYBE = /^(maybe|perhaps|possibly|probably|optional|later|future)$/i;
const ENGLISH_SKIP = /^(a|an|the|is|are|also|just|please|pls|plz|and|then|so|like|type|thing|things|hi|hello|hey|dear|thanks|thank|thx|regards|good|morning|evening|want|wants|needs?|should|have|has|be|it|that|there|will|would|of)$/i;

/** Tamil letters in one spelling, without invisible joiners. */
const clean = (s: string) => s.replace(/[​-‏]/g, '').normalize('NFC').toLowerCase();
const TAMIL = /\p{Script=Tamil}/u;

interface Entry { en: string; kind: Kind }
const exact = new Map<string, Entry>(), stems = new Map<string, Entry>();
const latin: [RegExp, Entry][] = [];
const caseOf = (list: [string, string, string][], col: 1 | 2) => list.flatMap(([m, ...f]) => (f[col - 1]!).split(col === 1 ? ' ' : '|').map((x) => [x, m] as const));
const tamilCase = new Map(caseOf(CASES, 1)), latinCase = new Map(caseOf(CASES, 2));
const tamilMode = new Map(caseOf(ENDINGS, 1) as (readonly [string, Mode])[]), latinMode = new Map(caseOf(ENDINGS, 2) as (readonly [string, Mode])[]);
const PLURAL = /^(?:களு|கள்|கள|க்களு|க்கள்|க்கள|ளு|ள்|ள|ங்களு|ங்கள்|ங்கள)/;
const alt = (m: Map<string, unknown>) => [...m.keys()].filter(Boolean).sort((a, b) => b.length - a.length).join('|');
for (const [en, kind, ta, tl] of WORDS) {
  for (const w of ta.split(' ').filter(Boolean).map(clean)) {
    const inflects = ['noun', 'role', 'unit', 'when', 'money', 'num', 'our'].includes(kind);
    (inflects ? stems : exact).set(w, { en, kind });
    // A final consonant takes the vowel of its ending: பொங்கல் + உக்கு = பொங்கலுக்கு.
    if (inflects && w.endsWith('்') && w.length > 3 && !stems.has(w.slice(0, -1))) stems.set(w.slice(0, -1), { en, kind });
  }
  if (!tl) continue;
  const ends = ['noun', 'role', 'unit', 'when', 'money', 'num'].includes(kind) ? `(${alt(latinCase)})?` : '';
  latin.push([new RegExp(`^(?:${tl})${ends}$`, 'i'), { en, kind }]);
}
for (const [en, ta] of VERBS) for (const w of ta.split(' ')) stems.set(clean(w), { en, kind: en === 'do' ? 'do' : 'verb' });
const latinVerbs: [RegExp, Entry][] = VERBS.filter((v) => v[2]).map(([en, , tl]) => [new RegExp(`^(?:${tl})(${alt(latinMode)})?$`, 'i'), { en, kind: en === 'do' ? 'do' : 'verb' }]);
const glued = new RegExp(`^((?:${GLUED})s?)(${alt(latinCase)})$`, 'i');

function tamilWord(w: string): Omit<Token, 'src' | 'start' | 'end'> {
  const whole = exact.get(w);
  if (whole) return { ...whole, tamil: true };
  // The longest known stem whose remaining letters are a real ending.
  for (let n = w.length; n > 0; n--) {
    const hit = stems.get(w.slice(0, n));
    if (!hit) continue;
    const rest = w.slice(n);
    if (hit.kind === 'verb' || hit.kind === 'do') {
      const mode = rest === '' ? 'bare' : tamilMode.get(rest);
      if (mode) return { ...hit, mode, tamil: true };
    } else {
      const c = rest === '' ? '' : tamilCase.get(rest) ?? tamilCase.get(rest.replace(PLURAL, ''));
      if (c !== undefined) return { ...hit, case: c, tamil: true };
    }
  }
  return { en: w, kind: 'noun', unknown: true, tamil: true };
}
function latinWord(w: string): Omit<Token, 'src' | 'start' | 'end'> {
  if (NOT_TAMIL.test(w)) return { en: w, kind: 'noun', tamil: false };
  for (const [re, hit] of latin) {
    const m = re.exec(w);
    if (m) return { ...hit, case: latinCase.get(m[1] ?? '') ?? '', tamil: true };
  }
  for (const [re, hit] of latinVerbs) {
    const m = re.exec(w);
    if (m) return { ...hit, mode: latinMode.get(m[1] ?? '') ?? 'bare', tamil: true };
  }
  // "venumnu": "nu" only says that the words before it are quoted.
  if (/[a-z]{4,}n?nu$/i.test(w)) { const t = latinWord(w.replace(/n?nu$/i, '')); if (t.tamil && !t.unknown) return t; }
  const g = glued.exec(w);
  if (g && latinCase.get(g[2]!) !== undefined && !/^s?$/i.test(g[2]!)) return { ...latinWord(g[1]!), case: latinCase.get(g[2]!)!, tamil: true };
  if (ENGLISH_VAGUE.test(w)) return { en: w, kind: 'vague', tamil: false };
  if (ENGLISH_ROLE.test(w)) return { en: w, kind: 'role', tamil: false };
  if (ENGLISH_WHEN.test(w)) return { en: w, kind: 'when', tamil: false };
  if (/^(weeks?|months?|days?|years?)$/i.test(w)) return { en: w, kind: 'unit', tamil: false };
  if (/^(budget|rupees|inr|usd|dollars?)$/i.test(w)) return { en: w, kind: 'money', tamil: false };
  if (ENGLISH_MAYBE.test(w)) return { en: w, kind: 'maybe', tamil: false };
  if (/^(one|two|three|four|five|six|seven|eight|nine|ten)$/i.test(w)) return { en: w, kind: 'num', tamil: false };
  if (/^but$/i.test(w)) return { en: w, kind: 'but', tamil: false };
  if (/^and$/i.test(w)) return { en: w, kind: 'and', tamil: false };
  if (/^(sorry|actually|correction)$/i.test(w)) return { en: w, kind: 'fix', tamil: false };
  if (/^(no|not|without|dont|don['’]t)$/i.test(w)) return { en: w, kind: 'reject', tamil: false };
  if (/^(within|before|by|for|with|on|in|at|to|from|max|maximum|around|about)$/i.test(w)) return { en: w, kind: 'skip', tamil: false };
  if (ENGLISH_SKIP.test(w)) return { en: w, kind: 'skip', tamil: false };
  const strange = LOOKS_TAMIL.test(w.toLowerCase()) && !ENGLISH_U.test(w.toLowerCase());
  return { en: w, kind: 'noun', tamil: strange, unknown: strange || undefined };
}

/** The same words return again and again while someone types. */
const words = new Map<string, Omit<Token, 'src' | 'start' | 'end'>>();
function lookUp(src: string) {
  let w = words.get(src);
  if (!w) {
    if (words.size > 5000) words.clear();
    words.set(src, (w = TAMIL.test(src) ? tamilWord(clean(src)) : latinWord(src)));
  }
  return w;
}

const WORD = /[₹$€£]?\s?\d+(?:[.,/:-]\d+)*(?:(?:k|st|nd|rd|th)(?![\p{L}\p{M}]))?|[\p{L}\p{M}‌‍]+(?:['’](?:s|t|m|re|ll)(?![\p{L}]))?|[&+]/giu;
/** One long message is read many times in a row, so recent results are kept. */
const seen = new Map<string, Token[]>();
export function tokensOf(text: string): Token[] {
  const known = seen.get(text);
  if (known) return known;
  const out: Token[] = [];
  WORD.lastIndex = 0;
  for (let m = WORD.exec(text); m; m = WORD.exec(text)) {
    let { index } = m, [src] = m;
    if (/^\s/.test(src)) { index++; src = src.slice(1); }
    ANY_PHRASE.lastIndex = index;
    const phrase = ANY_PHRASE.test(text) && PHRASES.map(([re, en, kind]) => { re.lastIndex = index; const hit = re.exec(text); return hit && { src: hit[0], en, kind }; }).find(Boolean);
    if (phrase) {
      out.push({ ...phrase, start: index, end: index + phrase.src.length, tamil: !/^(user|eye|as|asap)/i.test(phrase.src) });
      WORD.lastIndex = index + phrase.src.length;
      continue;
    }
    const at = { src, start: index, end: index + src.length };
    if (/\d/.test(src)) out.push({ ...at, en: src, kind: /^[₹$€£]|\dk$/i.test(src) ? 'money' : 'num', tamil: false });
    else if (/^[&+]$/.test(src)) out.push({ ...at, en: 'and', kind: 'and', tamil: false });
    else out.push({ ...at, ...lookUp(src) });
  }
  // "About page" is the name of a page.
  out.forEach((t, i) => { if (/^about$/i.test(t.src) && /^pages?$/.test(out[i + 1]?.en ?? '')) t.kind = 'noun'; });
  out.forEach((t, i) => {
    const a = out[i - 1], b = out[i + 1];
    // "Cash on delivery": a small English word between two English words stays.
    if (/^(on|of|for|with|to|in|at)$/i.test(t.src) && t.kind === 'skip' && a?.kind === 'noun' && !a.tamil && b?.kind === 'noun' && !b.tamil) Object.assign(t, { kind: 'adj' });
    // "Naan oru photographer", also written "na".
    if (i === 0 && /^na$/i.test(t.src)) Object.assign(t, { en: 'I', kind: 'me', tamil: true, unknown: undefined });
    // "Nu ninaikkiren" is a thought, not a decision.
    if (t.en === 'think') Object.assign(t, { kind: 'maybe', en: 'not sure' });
  });
  // "Illa, 3 page pothum" takes something back. "Logo illa" says there is none.
  const firstWord = out[0];
  if (firstWord?.kind === 'none' && out.length > 1) Object.assign(firstWord, { kind: 'fix', en: 'actually' });
  if (seen.size > 400) seen.clear();
  seen.set(text, out);
  return out;
}

/** Words that are Tamil for certain. Names such as "Namma Kadai" also appear in English messages, so they count only next to one of these. */
const SURE: Kind[] = ['want', 'reject', 'without', 'none', 'have', 'can', 'wish', 'maybe', 'verb', 'do', 'prep', 'but', 'ask', 'me', 'you'];
/** Short words that also exist in English or in names. */
const DOUBTFUL = /^(sir|bro|madam|hi|hello|ok|okay|sari|seri|da|ah|aa|thambi|akka|aag|aak|la|le|um|en|an|nan|pa|ma|da|sari|than|anna|var|vik|sei|pan|nama|vara|podum|super|mass|kadai|namma|nalla|pod|pott|pods?|katt|pathi|venda|varum|vaang|vang|thar|kudu|illa|ille|kooda|udan|lam|ila|enna|ku|nu|rs|low|padam|palli|kovil|veedu|pongal|diwali|lakhs?|rupees)$/i;
let lastLanguage: { text: string; language: Language } | null = null;
export function languageOf(text: string): Language {
  if (lastLanguage?.text === text) return lastLanguage.language;
  const tokens = tokensOf(text), total = tokens.length || 1;
  const script = tokens.filter((t) => TAMIL.test(t.src)).length;
  const typed = tokens.filter((t) => t.tamil && !t.unknown && !TAMIL.test(t.src));
  const sure = typed.filter((t) => (SURE.includes(t.kind) || /^irukk/i.test(t.src)) && !DOUBTFUL.test(t.src)).length;
  const language: Language = script / total >= 0.2 ? 'ta' : sure > 0 && (typed.length / total >= 0.12 || sure >= 4) ? 'tanglish' : 'en';
  lastLanguage = { text, language };
  return language;
}
/** The statement has Tamil in it. In a mixed message the English sentences are read by the English rules. */
export const hasTamil = (text: string) => tokensOf(text).some((t) => t.tamil && !t.unknown && (TAMIL.test(t.src) || !DOUBTFUL.test(t.src)));

/** A noun phrase with the little word that belongs to it: "bakery ku" is "for bakery". */
export interface Phrase { prep: string; words: Token[]; type: 'thing' | 'time' | 'money' | 'role'; start: number; end: number; /** Ends a list item ("gallery-um"). */ closes: boolean }
export interface Reading { phrases: Phrase[]; verb: string | null; mode: Mode | null; predicate: Kind | null; person: 'client' | 'developer' | null; vague: Token[]; unknown: number; en: string }

const datePrep = (prep: string, length: boolean) => (prep === 'before' ? 'before' : length ? (prep === 'on' ? 'in' : prep === 'for' ? 'in' : prep) : prep === 'on' ? 'in' : prep ? 'by' : '');
/** English words that become the verb in front of "pannanum": "order pannanum", but "website pannanum" makes a website. */
const DOABLE = /^(order|book|booking|login|log|sign|signup|register|search|pay|payment|upload|download|update|edit|delete|remove|add|chat|call|track|view|see|select|choose|filter|share|print|manage|create|post|comment|scan|cancel|apply|check|submit|send|launch|finish|complete|develop|design|build|handle|arrange|ready|confirm|approve|browse|buy|reserve|enquire|enquiry|contact|message|subscribe|donate|rate|review|compare|export|import|sync|reset|change|host|maintain|translate|publish|save|start|deliver|setup|attend|join|play|read|mark|assign|invite|schedule|calculate|generate|sell|rent|return|include|provide|show|display|verify|test|write|give|block)$/i;
const PREDICATE: Kind[] = ['want', 'reject', 'without', 'have', 'none', 'maybe', 'can', 'wish', 'ask'];
/** Reads one clause. `en` is its meaning in English word order, close enough for the English patterns to read it. */
export function read(text: string): Reading {
  const tokens = tokensOf(text), r: Reading = { phrases: [], verb: null, mode: null, predicate: null, person: null, vague: [], unknown: 0, en: '' };
  let words: Token[] = [], our = '';
  const tail: string[] = [], head: string[] = [];
  const close = (prep: string, closes = false, end?: number) => {
    // "Delivery Chennai kulla": delivery within Chennai.
    if (prep === 'within' && words.length > 1 && words.every((w) => w.kind === 'noun' && !w.tamil)) {
      const place = words.pop()!;
      close('');
      words = [place];
    }
    if (words.length) {
      const has = (k: Kind) => words.some((w) => w.kind === k), dated = has('unit') || words.some((w) => w.kind === 'when' && !/^(this|next|few|launch|deadline)$/i.test(w.en)) || words.some((w) => /^(\d{1,2}[/-]\d{1,2}([/-]\d{2,4})?|\d{1,2}(st|nd|rd|th))$/i.test(w.src));
      r.phrases.push({ prep: dated ? datePrep(prep, has('unit')) : prep, words, type: dated ? 'time' : has('money') || words.some((w) => /^[₹$€£]|\dk$/i.test(w.src)) ? 'money' : words.at(-1)!.kind === 'role' ? 'role' : 'thing', start: words[0]!.start, end: end ?? words.at(-1)!.end, closes });
    }
    words = [];
  };
  /** "Plots sell panna oru website": the verb says what the next thing is for. */
  const purpose = (i: number, verb: string) => {
    const t = tokens[i]!, next = tokens[i + 1];
    if ((t.mode && t.mode !== 'bare') || !words.length || !next || !['noun', 'num', 'vague', 'adj', 'our'].includes(next.kind) || !tokens.slice(i + 1).some((x) => x.kind === 'noun')) return false;
    close(`to ${verb}`, false, t.end);
    return true;
  };
  tokens.forEach((t, i) => {
    if (t.unknown) r.unknown++;
    const next = tokens[i + 1];
    if (i && /[,;\n]/.test(text.slice(tokens[i - 1]!.end, t.start))) close('');
    switch (t.kind) {
      case 'prep':
        if (words.length) close(t.en, false, t.end);
        else if (r.phrases.length) { const p = r.phrases.at(-1)!; p.prep = p.type === 'time' ? datePrep(t.en, p.words.some((w) => w.kind === 'unit')) : t.en; p.end = t.end; } // "pongal ku munnadi": the last one decides
        break;
      case 'and': if (words.length) close('', true); else if (r.phrases.length) r.phrases.at(-1)!.closes = true; break;
      case 'our': our = t.en; if (t.case === 'for') our = ''; break;
      case 'me': r.person = 'client'; break;
      case 'you': r.person = 'developer'; break;
      case 'vague': r.vague.push(t); head.push(t.en); break;
      case 'verb': if (purpose(i, t.en)) break; r.verb = r.verb && t.en === 'give' ? r.verb : t.en; r.mode = t.mode && t.mode !== 'bare' ? t.mode : r.mode; close(''); break;
      case 'do': {
        // "order pannanum": the English word before it is the verb.
        const before = words.at(-1);
        if (before && !before.unknown && before.kind === 'noun' && !before.case && tokens[i - 1] === before && DOABLE.test(before.en)) {
          words = words.slice(0, -1);
          if (purpose(i, before.en.toLowerCase())) break;
          r.verb = before.en.toLowerCase();
        } else r.verb ??= 'do';
        r.mode = t.mode && t.mode !== 'bare' ? t.mode : r.mode;
        close('');
        break;
      }
      case 'skip': if (t.en === 'all') close(''); if (/^(max|maximum|within|before|around|by)$/i.test(t.en)) head.push(t.en); break;
      case 'but': case 'fix': close(''); if (t.kind === 'fix') head.push(t.en); break;
      default:
        if (PREDICATE.includes(t.kind)) {
          close('');
          tail.push(t.en);
          if (t.kind === 'can') r.mode = 'can';
          else if (r.predicate !== 'reject' && r.predicate !== 'maybe') r.predicate = t.kind;
        } else if (t.en === 'only' && !words.length && r.phrases.length) {
          const p = r.phrases.at(-1)!;
          p.words = [...p.words, t]; p.end = t.end;
        } else {
          words.push(our && t.kind === 'noun' && !words.length ? { ...t, en: `${our} ${t.en}` } : t);
          if (t.kind === 'noun') our = '';
          if (t.case === 'and') close('', true);
          else if (t.case) close(t.case);
          else if (t.kind === 'role' && next && next.kind !== 'role') close('');
        }
    }
  });
  close('');
  if (r.mode === 'not') { r.predicate = 'reject'; tail.push('not needed'); }
  if (r.mode === 'want' || r.mode === 'order') tail.push('need');
  if (r.mode === 'ask') r.predicate = 'wish';
  if (r.mode === 'I' || r.mode === 'we') r.person = 'client';
  const part = (p: Phrase) => [p.type === 'time' || p.prep === 'up to' ? p.prep : '', say(p.words)].filter(Boolean).join(' ');
  r.en = [...head, ...r.phrases.map(part), r.verb ?? '', ...tail].filter(Boolean).join(' ');
  return r;
}

/** The words of a phrase in English. A Tamil word that is not in the list stays as the client wrote it, in quotes. */
export function say(words: Token[]): string {
  const out: string[] = [];
  for (const [i, w] of words.entries()) {
    // "Oru website" is "a website". The number only matters for amounts, time and pages.
    if (w.en === 'one' && !/^(page|pages)$/.test(words[i + 1]?.en ?? '') && !['unit', 'money'].includes(words[i + 1]?.kind ?? '')) continue;
    const one = words[i - 1] && /^(one|1)$/i.test(words[i - 1]!.en);
    const en = w.unknown ? `“${w.src}”` : w.kind === 'unit' && one ? w.en.replace(/s$/, '') : w.kind === 'when' && /^[a-z]/.test(w.en) && !/^(next|this|few|launch|deadline)$/i.test(w.en) ? w.en[0]!.toUpperCase() + w.en.slice(1) : w.en;
    if (en && out.at(-1)?.toLowerCase() !== en.toLowerCase()) out.push(en);
  }
  return out.join(' ');
}

/** "Menu, price, address kaattanum": the verb at the end belongs to the whole list. */
function joinLists(text: string, cuts: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  for (const [a, b] of cuts) {
    const r = read(text.slice(a, b)), last = out.at(-1);
    const verb = (r.verb || r.person) && !r.predicate?.match(/reject|without|none|maybe|ask/) && r.phrases.length > 0;
    out.push([a, b]);
    if (!last || !verb) continue;
    const hasRole = r.phrases.some((p) => p.type === 'role');
    let from = out.length - 1;
    for (let i = out.length - 2; i >= 0; i--) {
      const p = read(text.slice(...out[i]!));
      if (!/^\s*,/.test(text.slice(out[i]![1])) || p.predicate || p.verb || p.mode || !p.phrases.length || hasRole || p.phrases.some((x) => x.type === 'time' || x.type === 'money')) break;
      from = i;
      if (p.phrases.some((x) => x.type === 'role')) break;
    }
    if (from < out.length - 1) out.splice(from, out.length - from, [out[from]![0], b]);
  }
  return out;
}
/** Cuts a Tamil sentence into clauses. The verb comes last in Tamil, so a clause also ends after "venum" and "vendam". */
export function cutTamil(text: string): [number, number][] {
  const tokens = tokensOf(text), cuts: [number, number][] = [];
  let from = 0;
  const cut = (end: number, next: number) => { if (text.slice(from, end).trim()) cuts.push([from, end]); from = next; };
  tokens.forEach((t, i) => {
    const next = tokens[i + 1];
    if (!next) return;
    const gap = text.slice(t.end, next.start), stop = gap.search(/[;,:](?=\s|\D)|\s[-–—]\s/);
    if (stop >= 0 && !(gap.includes(':') && !/[;,]/.test(gap))) return cut(t.end + stop, next.start);
    if (next.kind === 'but') return cut(next.start, next.end);
    const ends = t.kind === 'want' || t.kind === 'reject' && t.tamil || t.kind === 'without' && t.tamil || t.kind === 'have' || ((t.kind === 'verb' || t.kind === 'do') && !!t.mode && ['want', 'order', 'I', 'we', 'not'].includes(t.mode));
    const goesOn = next.kind === 'skip' && next.tamil || ['want', 'reject', 'none', 'maybe', 'wish', 'can', 'have', 'verb', 'do'].includes(next.kind) && !next.case;
    // "App venum, delivery ku": who or what it is for may follow the verb.
    const rest = tokens.slice(i + 1), trailing = rest.length <= 3 && rest.every((x) => x.kind === 'noun' || x.kind === 'our' || x.kind === 'prep') && (rest.at(-1)!.en === 'for' || rest.at(-1)!.case === 'for');
    if (ends && !goesOn && !trailing) cut(t.end, next.kind === 'and' ? next.end : next.start);
  });
  cut(text.length, text.length);
  return joinLists(text, cuts);
}

/* ---- What a clause asks for, in English ---- */

export interface Wanted { type: 'want' | 'limit' | 'time' | 'money' | 'duty'; text: string; start: number; end: number }
/** Verbs that only say "make it". What is made is the requirement. */
const MAKING = /^(do|add|create|give|get|finish|launch|start|develop|design|build|make|ready|complete|deliver|send|handle|include|setup)$/;
const DUTY = /^(send|give|write|handle|take|pay|share|upload|provide|arrange|prepare|host|bring|print|manage|supply)$/;
const SUPPLIES = /logo|brand|content|text|photo|image|picture|video|domain|hosting|server/i;
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const join = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : l[0] ?? '');
/** "Photos" in the middle of a sentence is "photos". Names keep their capital. */
const low = (s: string) => (COMMON.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const COMMON = new RegExp(`^(?:${GLUED}|text|image|picture|brand|class|live|pop|plot|work|ticket|teacher|buyer|kid|children|patient)s?\\b`, 'i');
const hasNumber = (p: Phrase) => p.words.some((w) => w.kind === 'num' || /\d/.test(w.src));

const after = (p: Phrase) => (/^online$/i.test(say(p.words)) ? 'online' : `${p.prep} ${low(say(p.words))}`);
/** "bakery ku website" is a website for the bakery: what comes first in Tamil comes last in English. */
function things(phrases: Phrase[]): { text: string; start: number; end: number }[] {
  const out: { text: string; start: number; end: number }[] = [];
  let before: Phrase[] = [];
  for (const p of phrases) {
    if (!say(p.words)) continue;
    if (p.prep && !p.closes) { before.push(p); continue; }
    out.push({ text: [say(p.words), ...before.map(after)].join(' '), start: before[0]?.start ?? p.start, end: p.end });
    before = [];
  }
  if (before.length) {
    const rest = before.map(after).join(' ');
    if (out.length) out.at(-1)!.text += ` ${rest}`;
    else out.push({ text: before.map((b, i) => (i ? after(b) : say(b.words))).join(' '), start: before[0]!.start, end: before.at(-1)!.end });
  }
  return out.filter((x) => x.text.trim());
}

/** Everything one clause says the client wants, does not want or will do. The text is English, the range points at the client's own words. */
export function wantedIn(text: string): Wanted[] {
  const r = read(text), all = { start: 0, end: text.length };
  const goods = r.phrases.filter((p) => p.type === 'thing'), who = r.phrases.find((p) => p.type === 'role' && p.prep !== 'of');
  const list = things(goods);
  if (r.predicate === 'reject' || r.predicate === 'without' || /^no\b|\bnot needed\b/.test(r.en)) {
    const l = things(r.phrases.filter((p) => p.type !== 'role')), now = tokensOf(text).some((t) => t.en === 'now') ? ' for now' : '';
    if (who && r.verb && !MAKING.test(r.verb)) return [{ type: 'limit', text: `${upper(say(who.words))} do not need to ${[r.verb, join(l.map((x) => low(x.text)))].filter(Boolean).join(' ')}`, ...all }];
    return l.length ? l.map((x) => ({ type: 'limit', text: `No ${low(x.text)}${now}`, start: l.length > 1 ? x.start : 0, end: l.length > 1 ? x.end : text.length })) : r.verb ? [{ type: 'limit', text: `Must not ${r.verb}`, ...all }] : [];
  }
  if (r.predicate === 'none' || r.predicate === 'maybe' || r.predicate === 'ask') return [];
  const names = list.map((x) => low(x.text));
  const generic = !r.verb || MAKING.test(r.verb);
  // "Naan oru photographer", "naanga travels nadathurom": about the client, not a wish.
  if (r.person === 'client' && !r.predicate && r.mode !== 'want' && r.mode !== 'order' && r.mode !== 'can' && !(r.verb && DUTY.test(r.verb))) return [];
  // "Price low ah irukkanum" asks for something that cannot be checked yet.
  if (r.vague.length && generic && names.length && names.every((n) => /^(price|cost|budget|design)$/i.test(n))) return [];
  const dates = r.phrases.filter((p) => p.type === 'time').map((p) => `${p.prep} ${say(p.words)}`.trim());

  const client = (r.mode === 'I' || r.mode === 'we') && !!r.verb && DUTY.test(r.verb), developer = r.person === 'developer' && !!r.verb && DUTY.test(r.verb) && r.mode !== 'can';
  if (names.length && (client || developer || (r.verb === 'handle' && r.mode === 'order'))) {
    const verb = client && r.verb === 'give' ? 'provide' : r.verb;
    return [{ type: 'duty', text: [client ? 'Client' : 'Developer', 'will', verb, 'the', join(names), ...dates].join(' '), ...all }];
  }
  if (r.predicate === 'have') return names.length && names.every((n) => SUPPLIES.test(n)) ? [{ type: 'duty', text: `${upper(join(names))}: ready, the client has ${names.length > 1 ? 'them' : 'it'}`, ...all }] : [];

  const out: Wanted[] = [];
  const several = r.phrases.length > 1;
  const span = (p: Phrase) => (several ? { start: p.start, end: p.end } : all);
  if (!who) {
    for (const p of r.phrases) {
      if (p.type === 'time') out.push({ type: 'time', text: `${r.verb === 'launch' && r.mode === null ? 'Starts' : 'Deadline'}: ${p.prep} ${say(p.words)}`.replace(/\s+/g, ' '), ...span(p) });
      if (p.type === 'money' && hasNumber(p)) out.push({ type: 'money', text: `Budget: ${/up to|within|by/.test(p.prep) || /^max/i.test(r.en) ? 'up to ' : ''}${say(p.words.filter((w) => !/budget/i.test(w.en)))}`, ...span(p) });
    }
  }
  const whole = out.length ? null : all;
  if (r.verb === 'like') {
    const kind = who ?? r.phrases[0];
    if (kind) out.push({ type: 'want', text: `Must appeal to ${low(say(kind.words))}`, ...all });
  } else if (who && r.verb) {
    out.push({ type: 'want', text: upper([say(who.words), 'can', r.verb, join(names), ...dates].filter(Boolean).join(' ')), ...all });
  } else if (r.verb === 'show' && names.length) out.push({ type: 'want', text: `Show ${join(names)}`, ...(whole ?? { start: list[0]!.start, end: list.at(-1)!.end }) });
  else if (!generic) out.push({ type: 'want', text: upper([r.mode === 'can' ? 'can' : '', r.verb, join(names)].filter(Boolean).join(' ')), ...all });
  else if (list.length) {
    for (const x of list) out.push({ type: 'want', text: upper(who ? `${x.text} for ${low(say(who.words))}` : x.text), ...(whole && list.length === 1 ? whole : { start: x.start, end: x.end }) });
  }
  return out;
}

/** A short English version of something the client wrote. Words that are not in the list stay in quotes. */
export function toEnglish(text: string): string {
  return cutTamil(text).flatMap(([a, b]) => {
    const part = text.slice(a, b), found = wantedIn(part).map((w) => w.text);
    return found.length ? found : [upper(read(part).en)];
  }).filter(Boolean).join('; ');
}
/** A change request in English word order: "menu page la price add pannunga" is "add price on menu page". For Scope Guard. */
export function requestInEnglish(text: string): string {
  if (languageOf(text) === 'en') return text;
  return text.split(/\n|(?<=[.!?])\s+/).flatMap((line) => cutTamil(line).map(([a, b]) => {
    const part = line.slice(a, b), r = read(part), what = things(r.phrases).map((x) => x.text).join(', ');
    return `${r.verb && r.verb !== 'do' ? r.verb : r.predicate === 'want' || r.mode === 'want' ? 'add' : ''} ${what || r.en}`.trim();
  })).filter(Boolean).join('. ');
}
/** "20 thousand", "20k" and "20,000" are one amount. */
export const amounts = (s: string) => s.replace(/(\d),(?=\d)/g, '$1').replace(/(\d+(?:\.\d+)?)\s*(k\b|thousand|lakhs?)/gi, (_, n: string, unit: string) => String(Number(n) * (/lakh/i.test(unit) ? 100_000 : 1000)));
/** A short answer such as "25 aayiram rupees" has no grammar words to tell its language by, so here the share of Tamil words decides. */
export const isTamilAnswer = (text: string) => languageOf(text) !== 'en' || (hasTamil(text) && tokensOf(text).filter((t) => t.tamil && !t.unknown).length * 2 >= tokensOf(text).filter((t) => !/^\d/.test(t.src)).length);
export const unknownIn = (text: string) => tokensOf(text).filter((t) => t.unknown).length;
