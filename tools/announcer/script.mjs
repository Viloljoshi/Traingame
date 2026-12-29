// Every phrase a call can be made of, with its words in Marathi, Hindi and English. The computer's voice needs them all: a call that is not on the recordings in full is wholly its own.
import { EXPRESSES, SAFETY, spokenPlatform } from '../../src/audio/announce.js';
import { onward, passed, RECORDED } from '../../src/game/platformCalls.js';
import { Network } from '../../src/sim/network.js';

const MR =
  'शून्य एक दोन तीन चार पाच सहा सात आठ नऊ दहा अकरा बारा तेरा चौदा पंधरा सोळा सतरा अठरा एकोणीस वीस एकवीस बावीस तेवीस चोवीस पंचवीस सव्वीस सत्तावीस अठ्ठावीस एकोणतीस तीस एकतीस बत्तीस तेहतीस चौतीस पस्तीस छत्तीस सदतीस अडतीस एकोणचाळीस चाळीस एक्केचाळीस बेचाळीस त्रेचाळीस चव्वेचाळीस पंचेचाळीस सेहेचाळीस सत्तेचाळीस अठ्ठेचाळीस एकोणपन्नास पन्नास एक्कावन्न बावन्न त्रेपन्न चोपन्न पंचावन्न छप्पन्न सत्तावन्न अठ्ठावन्न एकोणसाठ'.split(
    ' ',
  );
const HI =
  'शून्य एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चौवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ'.split(
    ' ',
  );
/** names of the trains as they are spoken; the English voice reads the last one */
const TRAINS = {
  mandovi: ['मांडवी एक्सप्रेस', 'Mandovi Express'],
  nandigram: ['नंदीग्राम एक्सप्रेस', 'Nandigram Express'],
  tutari: ['तुतारी एक्सप्रेस', 'Tutari Express'],
  queen: ['डेक्कन क्वीन', 'Deccan Queen'],
  deccan: ['डेक्कन एक्सप्रेस', 'Deccan Express'],
  sinhagad: ['सिंहगड एक्सप्रेस', 'Sinhagad Express'],
  konark: ['कोणार्क एक्सप्रेस', 'Konark Express'],
  koyna: ['कोयना एक्सप्रेस', 'Koyna Express'],
  udyan: ['उद्यान एक्सप्रेस', 'Udyan Express'],
  godan: ['गोदान एक्सप्रेस', 'Godan Express'],
  kamayani: ['कामायनी एक्सप्रेस', 'Kamayani Express'],
  janshatabdi: ['जन शताब्दी एक्सप्रेस', 'Jan Shatabdi Express'],
  shatabdi: ['शताब्दी एक्सप्रेस', 'Shatabdi Express'],
  vidarbha: ['विदर्भ एक्सप्रेस', 'Vidarbha Express'],
  panchavati: ['पंचवटी एक्सप्रेस', 'Panchavati Express'],
  siddheshwar: ['सिद्धेश्वर एक्सप्रेस', 'Siddheshwar Express'],
  pragati: ['प्रगती एक्सप्रेस', 'Pragati Express'],
  punjab: ['पंजाब मेल', 'Punjab Mail'],
  sevagram: ['सेवाग्राम एक्सप्रेस', 'Sevagram Express'],
  chennai: ['चेन्नई एक्सप्रेस', 'Chennai Express'],
  duronto: ['दुरांतो एक्सप्रेस', 'Duronto Express'],
  pushpak: ['पुष्पक एक्सप्रेस', 'Pushpak Express'],
  matsyagandha: ['मत्स्यगंधा एक्सप्रेस', 'Matsyagandha Express'],
  hussainsagar: ['हुसैनसागर एक्सप्रेस', 'Hussainsagar Express'],
  gitanjali: ['गीतांजली एक्सप्रेस', 'Gitanjali Express'],
  howrah: ['हावडा मेल', 'Howrah Mail'],
  gujaratmail: ['गुजरात मेल', 'Gujarat Mail'],
  golden: ['गोल्डन टेम्पल मेल', 'Golden Temple Mail'],
  ranee: ['फ्लाइंग रानी', 'Flying Ranee'],
  paschim: ['पश्चिम एक्सप्रेस', 'Paschim Express'],
  karnavati: ['कर्णावती एक्सप्रेस', 'Karnavati Express'],
  rajdhani: ['राजधानी एक्सप्रेस', 'Rajdhani Express'],
  avantika: ['अवंतिका एक्सप्रेस', 'Avantika Express'],
  saurashtra: ['सौराष्ट्र एक्सप्रेस', 'Saurashtra Express'],
  netravati: ['नेत्रावती एक्सप्रेस', 'Netravati Express'],
  devagiri: ['देवगिरी एक्सप्रेस', 'Devagiri Express'],
  mahalaxmi: ['महालक्ष्मी एक्सप्रेस', 'Mahalaxmi Express'],
  tapovan: ['तपोवन एक्सप्रेस', 'Tapovan Express'],
  konkankanya: ['कोकण कन्या एक्सप्रेस', 'Konkan Kanya Express'],
  vande: ['वंदे भारत एक्सप्रेस', 'Vande Bharat Express'],
  amrit: ['अमृत भारत एक्सप्रेस', 'Amrit Bharat Express'],
  tejas: ['तेजस एक्सप्रेस', 'Tejas Express'],
  indrayani: ['इंद्रायणी एक्सप्रेस', 'Indrayani Express'],
  mahanagari: ['महानगरी एक्सप्रेस', 'Mahanagari Express'],
  humsafar: ['हमसफर एक्सप्रेस', 'Humsafar Express'],
  garibrath: ['गरीब रथ एक्सप्रेस', 'Garib Rath Express'],
};
const SAFE = {
  tracks: [
    'रेल्वे रूळ ओलांडणे धोकादायक आहे. कृपया पादचारी पुलाचा वापर करा.',
    'रेल की पटरी पार करना खतरनाक है. कृपया पैदल पुल का इस्तेमाल करें.',
    'Crossing the railway tracks is dangerous. Please use the foot over bridge.',
  ],
  moving: ['कृपया चालत्या गाडीत चढण्याचा किंवा उतरण्याचा प्रयत्न करू नका.', 'कृपया चलती गाड़ी में चढ़ने या उतरने की कोशिश न करें.', 'Please do not board or alight from a moving train.'],
  edge: ['कृपया पिवळ्या पट्टीच्या मागे उभे राहा.', 'कृपया पीली पट्टी के पीछे खड़े रहें.', 'Please stand behind the yellow line.'],
  roof: [
    'गाडीच्या टपावरून प्रवास करणे धोकादायक आणि दंडनीय अपराध आहे.',
    'गाड़ी की छत पर यात्रा करना खतरनाक और दंडनीय अपराध है.',
    'Travelling on the roof of a train is dangerous and a punishable offence.',
  ],
  bags: [
    'बेवारस वस्तूंना हात लावू नका. अशी वस्तू दिसल्यास रेल्वे पोलिसांना कळवा.',
    'लावारिस वस्तुओं को हाथ न लगाएँ. ऐसी वस्तु दिखने पर रेलवे पुलिस को सूचित करें.',
    'Do not touch any unattended object. Please inform the railway police.',
  ],
  door: ['कृपया गाडीच्या दरवाजात उभे राहू नका.', 'कृपया गाड़ी के दरवाजे पर खड़े न रहें.', 'Please do not stand near the doors of the train.'],
};

/**
 * Stations that are said otherwise than the network data spells them. n: written the way the Indian English voice comes closest to the Marathi clip;
 * names that are not here it reads right as they stand.
 */
const SAID = {
  SHAD: { hi: 'शहाड' }, // शहद would be honey
  SION: { hi: 'सायन', n: 'Saayan' },
  ASO: { mr: 'आसनगाव', hi: 'आसनगाँव' },
  ATG: { mr: 'आटगाव', hi: 'आटगाँव', n: 'Aatgaon' },
  PDI: { hi: 'पलसधरी', n: 'Palas dhari' },
  ABY: { hi: 'आंबिवली', n: 'Aambivli' },
  DIC: { hi: 'दहिसर', n: 'Daheesar' },
  BUD: { mr: 'बदलापूर' },
  TNA: { n: 'Thaane' },
  KLVA: { n: 'Kalvaa' },
  ULNR: { n: 'Ulhaasnagar' },
  VGI: { n: 'Vaangani' },
  SHLU: { n: 'Sheloo' },
  BVS: { n: 'Bhivapuri Road' },
  LWJ: { n: 'Lauji' },
  VSD: { n: 'Vaasind' },
  OMB: { n: 'Umbarmali' },
  MIRA: { n: 'Meera Road' },
  NSP: { n: 'Naala sopara' },
  KILE: { n: 'Kandivali' },
  MDD: { n: 'Malaad' },
  MLND: { n: 'Mooloond' },
  THS: { n: 'Taanshet' },
  KLY: { n: 'Kelavali' },
  KJRD: { n: 'Kaanjoor Maarg' },
  RRD: { n: 'Ray Road' },
  SVE: { n: 'Shivdi' },
  VDLR: { n: 'Vadaala Road' },
  GTBN: { n: 'G T B Nagar' },
  CHF: { n: 'Chunaa bhatti' },
  TKNG: { n: 'Tilak Nagar' },
  GV: { n: 'Govandi' },
  MNKD: { n: 'Maankhurd' },
  VSH: { n: 'Vaashi' },
  SNCR: { n: 'Saanpaada' },
  JNJ: { n: 'Jui Nagar' },
  SWDV: { n: 'Seawoods Daraave' },
  BEPR: { n: 'C B D Belaapur' },
  KHAG: { n: 'Khaarghar' },
  MANR: { n: 'Maan sarovar' },
  KNDS: { n: 'Khaandeshwar' },
  DIGH: { hi: 'दीघा गाँव', n: 'Dighaa Gaon' },
  RABE: { n: 'Rabaale' },
  KPHN: { n: 'Kopar Khairane' },
  TUH: { n: 'Turbhe' },
};

const three = (name, mr, hi, en) => [
  [`${name}-mr`, 'mr', mr],
  [`${name}-hi`, 'hi', hi],
  [`${name}-en`, 'en', en],
];
const spoken = (label) => {
  const n = parseInt(label, 10);
  const a = /A$/.test(label);
  return [MR[n] + (a ? ' ए' : ''), HI[n] + (a ? ' ए' : ''), n + (a ? ' A' : '')];
};

function platform(label) {
  const [mr, hi, en] = spoken(label);
  return [
    ...three(`arr-${label}`, `प्लॅटफॉर्म क्रमांक ${mr} वर येणारी लोकल,`, `प्लेटफॉर्म क्रमांक ${hi} पर आने वाली लोकल,`, `The train arriving on platform number ${en},`),
    ...three(`std-${label}`, `प्लॅटफॉर्म क्रमांक ${mr} वर उभी असलेली लोकल,`, `प्लेटफॉर्म क्रमांक ${hi} पर खड़ी हुई लोकल,`, `The train standing on platform number ${en},`),
    ...three(
      `thr-${label}`,
      `प्लॅटफॉर्म क्रमांक ${mr} वरून एक जलद गाडी न थांबता जात आहे. कृपया प्लॅटफॉर्मच्या कडेपासून दूर उभे राहा.`,
      `प्लेटफॉर्म क्रमांक ${hi} से एक तेज गाड़ी बिना रुके गुज़र रही है. कृपया प्लेटफॉर्म के किनारे से दूर खड़े रहें.`,
      `A fast train is passing through platform number ${en}. Please stand away from the platform edge.`,
    ),
    ...three(`xar-${label}`, `प्लॅटफॉर्म क्रमांक ${mr} वर येत आहे.`, `प्लेटफॉर्म क्रमांक ${hi} पर आ रही है.`, `is arriving on platform number ${en}.`),
  ];
}
function numbers() {
  const hours = Array.from({ length: 12 }, (_, i) => i + 1);
  const minutes = Array.from({ length: 59 }, (_, i) => i + 1);
  return [
    ...hours.flatMap((h) => [
      ...three(`hr-${h}`, `${MR[h]} वाजून`, `${HI[h]} बजकर`, `leaving at ${h} hours and`),
      ...three(`oc-${h}`, `${MR[h]} वाजताची`, `${HI[h]} बजे की`, `leaving at ${h} hours.`),
    ]),
    ...minutes.flatMap((m) => three(`mn-${m}`, `${MR[m]} मिनिटांची`, `${HI[m]} मिनट की`, `${m} minute${m > 1 ? 's' : ''}.`)),
    ...MR.slice(0, 10).flatMap((w, d) => three(`d-${d}`, w, HI[d], String(d))),
  ];
}
function coaches() {
  const n = { 12: ['बारा', 'बारह', 'twelve'], 15: ['पंधरा', 'पंद्रह', 'fifteen'] };
  const kind = { s: ['धीमी', 'धीमी', 'slow'], f: ['जलद', 'तेज', 'fast'] };
  return Object.entries(n).flatMap(([c, [mr, hi, en]]) =>
    Object.entries(kind).flatMap(([k, [m, h, e]]) => [
      ...three(`c${c}-${k}`, `${mr} डब्यांची ${m} लोकल आहे.`, `${hi} डिब्बों की ${h} लोकल है.`, `is ${en} coach ${e} local for`),
      ...three(`a${c}-${k}`, `${mr} डब्यांची वातानुकूलित ${m} लोकल आहे.`, `${hi} डिब्बों की वातानुकूलित ${h} लोकल है.`, `is ${en} coach air conditioned ${e} local for`),
    ]),
  );
}
function station(c, s, sys) {
  const go = sys === 'WR' ? ['करिता', 'के लिए'] : ['जाणारी', 'जाने वाली'];
  return [
    ...three(`n-${c}`, `${s.mr},`, `${s.hi},`, `${s.n},`),
    ...three(`nx-${c}`, `पुढील स्टेशन, ${s.mr}.`, `अगला स्टेशन, ${s.hi}.`, `Next station, ${s.n}.`),
    [`an-${c}-en`, 'en', `and ${s.n}.`], // the last of several stops
    [`fin-${c}-en`, 'en', `${s.n}.`], // the only one
    [`to-${c}-mr`, 'mr', `${s.mr} ${go[0]}`],
    [`to-${c}-hi`, 'hi', `${s.hi} ${go[1]}`],
    [`this-${c}-s-en`, 'en', `This is the slow local for ${s.n}.`],
    [`this-${c}-f-en`, 'en', `This is the fast local for ${s.n}.`],
  ];
}
/** in the words of the recording: "जलद लोकल आज ... मिनिटे उशिराने अपेक्षित आहे" */
const late = [5, 10, 15, 20, 30].flatMap((m) => [
  ...['s धीमी धीमी', 'f जलद तेज'].flatMap((x) => {
    const [k, mr, hi] = x.split(' ');
    return [
      [`late-${k}-${m}-mr`, 'mr', `${mr} लोकल, आज ${MR[m]} मिनिटे उशिराने अपेक्षित आहे.`],
      [`late-${k}-${m}-hi`, 'hi', `${hi} लोकल, आज ${HI[m]} मिनट देरी से आने की संभावना है.`],
    ];
  }),
  [`late-${m}-en`, 'en', `This local is expected about ${m} minutes late today.`],
]);
const COMMON = [
  ...three('attn', 'प्रवाशांनी कृपया लक्ष द्यावे.', 'यात्री कृपया ध्यान दें.', 'Your attention please.'),
  ...three('all', 'ही लोकल सर्व स्थानकांवर थांबेल.', 'यह लोकल सभी स्थानकों पर रुकेगी.', 'This local will halt at all stations.'),
  ...three('loc', 'ही लोकल', 'यह लोकल', 'This local will halt at'),
  ...three('halts', 'या स्थानकांवर थांबेल.', 'स्थानकों पर रुकेगी.').slice(0, 2),
  ...three('then-all', 'पुढे सर्व स्थानकांवर थांबेल.', 'आगे सभी स्थानकों पर रुकेगी.', 'After that it will halt at all stations.'),
  ...three('locw', 'ही लोकल', 'यह लोकल', 'This train is fast between'),
  ...three('nohalt', 'या स्थानकांदरम्यान कुठल्याही स्थानकावर थांबणार नाही.', 'के बीच किसी भी स्थानक पर नहीं रुकेगी.', 'without stopping.'),
  ...three('ends', 'येथे समाप्त होत आहे. कृपया या लोकलमध्ये चढू नका.', 'यहाँ समाप्त हो रही है. कृपया इस लोकल में न चढ़ें.', 'terminates here. Please do not board this train.'),
  ...three('sorry', 'प्रवाशांना होणाऱ्या गैरसोयीबद्दल आम्ही दिलगीर आहोत.', 'यात्रियों को होने वाली असुविधा के लिए हमें खेद है.', 'The inconvenience caused is deeply regretted.'),
  ...three('trno', 'गाडी क्रमांक', 'गाड़ी संख्या', 'Train number'),
  ...three('last', 'हे या गाडीचे शेवटचे स्टेशन आहे. सर्व प्रवाशांनी कृपया उतरावे.', 'यह इस गाड़ी का अंतिम स्टेशन है. सभी यात्री कृपया उतर जाएँ.', 'This train terminates here. All passengers are requested to alight.'),
  ...three('door-l', 'दरवाजे डाव्या बाजूला उघडतील.', 'दरवाजे बाईं ओर खुलेंगे.', 'Doors will open on the left.'),
  ...three('door-r', 'दरवाजे उजव्या बाजूला उघडतील.', 'दरवाजे दाईं ओर खुलेंगे.', 'Doors will open on the right.'),
  ...three('gap', 'गाडी आणि प्लॅटफॉर्ममधील अंतराकडे लक्ष द्या.', 'गाड़ी और प्लेटफॉर्म के बीच के अंतर का ध्यान रखें.', 'Please mind the gap between the train and the platform.'),
]; // prettier-ignore

/** platforms of the big stations that a map may lack */
const ALSO = Array.from({ length: 14 }, (_, i) => String(i + 1));

/** every two stations a Western Railway fast train runs between without stopping */
function runs(net, locals) {
  const order = net.order.WR;
  const out = new Set();
  for (const t of locals.filter((x) => x.sys === 'WR'))
    for (let i = 1; i < t.s.length; i++) {
      const [a, b] = [t.s[i - 1][0], t.s[i][0]];
      if (Math.abs(order.indexOf(a) - order.indexOf(b)) > 1) out.add(`${a} ${b}`);
    }
  return [...out].map((x) => x.split(' '));
}

/** English for the stretches a fast train runs through; Marathi and Hindi put them together from names */
function skips(data, locals, st) {
  const net = new Network(structuredClone(data));
  const out = new Set();
  for (const t of locals) for (let i = 1; i < t.s.length; i++) if (passed(net, t.sys, t.s[i - 1][0], t.s[i][0])) out.add(`${t.s[i - 1][0]}-${t.s[i][0]}`);
  return [...out].map((r) => [
    `skip-${r}-en`,
    'en',
    `This local will not halt between ${r
      .split('-')
      .map((c) => st[c].n)
      .join(' and ')}.`,
  ]);
}

/** English for how Central fast trains go on; in Marathi and Hindi these are on the recordings */
function central(data, locals, st) {
  const net = new Network(structuredClone(data));
  const stretches = new Set();
  for (const t of locals.filter((x) => x.sys === 'CR')) {
    const codes = t.s.map((s) => s[0]);
    for (let i = 0; i < codes.length - 1; i++) for (const r of onward(net, 'CR', codes.slice(i)).runs || []) stretches.add(r.join('-'));
  }
  return [
    ['then-en', 'en', 'After that, it will halt at'],
    ...[...RECORDED].map((c) => [`upto-${c}-en`, 'en', `all stations up to ${st[c].n}.`]),
    ...[...stretches].map((r) => [`g-${r}-en`, 'en', `${r.split('-').map((c) => st[c].n).join(' to ')},`]),
  ]; // prettier-ignore
}

/**
 * @param {object} net public/data/net.json
 * @param {object[]} trips public/data/trips.json
 * @returns {[string, string, string][]} clip name, language, words
 */
export function script(net, trips) {
  const locals = trips.filter((t) => t.k === 'L');
  const st = Object.fromEntries(Object.entries(net.stations).map(([c, s]) => [c, { ...s, ...SAID[c] }]));
  const codes = [...new Set([...Object.keys(net.pf), ...locals.flatMap((t) => [t.to, ...t.s.map((s) => s[0])])])].filter((c) => st[c]);
  const mapped = [...Object.values(net.pf).flatMap((x) => Object.values(x)), ...net.loops.map((l) => l.no)];
  const labels = [...new Set([...mapped.map(spokenPlatform), ...ALSO])];
  const west = new Set(net.order.WR);
  const all = [
    ...labels.flatMap(platform),
    ...numbers(),
    ...coaches(),
    ...codes.flatMap((c) => station(c, st[c], west.has(c) ? 'WR' : 'CR')),
    ...runs(net, locals).flatMap(([a, b]) => three(`g-${a}-${b}`, `${st[a].mr} ते ${st[b].mr},`, `${st[a].hi} से ${st[b].hi},`, `${st[a].n} to ${st[b].n},`)),
    ...central(net, locals, st),
    ...skips(net, locals, st),
    ...EXPRESSES.flatMap(([id]) => three(`x-${id}`, TRAINS[id][0], TRAINS[id][0], TRAINS[id][1])),
    ...SAFETY.flatMap((id) => three(`safe-${id}`, ...SAFE[id])),
    ...late,
    ...COMMON,
  ];
  return all.map(([name, lang, words]) => [name, lang, words.replace(/\u200d/g, '')]);
}
