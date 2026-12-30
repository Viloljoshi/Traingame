// The list of clips to make: every sentence of src/audio/announcer/words.js for every station and line, and how names are pronounced.
import { IN_THE_HALL, LANGS, MOST_MINUTES, PLAIN, WITH_DESTINATION, WITH_LINE, WITH_STATION, wordsOf } from '../../src/audio/announcer/words.js';
import { hindiVowels, moved, spoken } from './indic.mjs';

/** Words as they are said, where that differs from how they are written. '|' parts words that have grown together, see indic.mjs. */
const MR = {
  कृपया: 'कृ|पया',
  अंतराकडे: 'अं|तरा|कडे',
  यांमधील: 'यां|मधील',
  शेवटचे: 'शेवट|चे',
  छत्रपती: 'छत्र|पती',
  द्रुतगती: 'द्रुत|गती',
  कॉलनी: 'कॉ|लनी',
  अग्निशमन: 'अग्नि|शमन',
  कासारवडवली: 'कासार|वडवली',
  जुईनगर: 'जुई|नगर',
  भायखळा: 'भाय|खळा',
  वाकळण: 'वाक|ळण',
  साकीनाका: 'साकी|नाका',
  चर्चगेट: 'चर्च|गेट',
  ग्रँट: 'ग्रांट',
  नॅशनल: 'नॆशनल',
  कॅडबरी: 'कॆडबरी',
  सिप्झ: 'सीप्ज़',
  जेव्हीएलआर: 'जे वी एल आर',
  बीकेसी: 'बी के सी',
  आझाद: 'आज़ाद',
  सांताक्रूझ: 'सांताक्रूज़',
  बाजार: 'बाज़ार',
  चौक: 'त्सौक', // before a back vowel the Marathi च is "ts"
  एव्हरशाईन: 'एवर|शाईन',
  टिकुजिनीवाडी: 'टिकुजिनी|वाडी',
  आंतरराज्य: 'आंतर|राज्य',
  सुभाषचंद्र: 'सुभाष|चंद्र',
  भगतसिंग: 'भगत|सिंग',
  लोकमान्य: 'लोक|मान्य',
  कापूरबावडी: 'कापूर|बावडी',
};
const HI = {
  कृपया: 'क्रि|पया',
  यह: 'ये',
  वह: 'वो',
  पहले: 'पॆहले',
  छत्रपति: 'छत्र|पति',
  अग्निशमन: 'अग्नि|शमन',
  कासारवडवली: 'कासार|वडवली',
  जुईनगर: 'जुई|नगर',
  भायखला: 'भाय|खला',
  साकीनाका: 'साकी|नाका',
  चर्चगेट: 'चर्च|गेट',
  जेवीएलआर: 'जे वी एल आर',
  बीकेसी: 'बी के सी',
  एवरशाइन: 'एवर|शाइन',
  टिकुजिनीवाड़ी: 'टिकुजिनी|वाड़ी',
  अंतरराज्यीय: 'अंतर|राज्यीय',
  लोकमान्य: 'लोक|मान्य',
  कापुरबावड़ी: 'कापुर|बावड़ी',
  वाकलन: 'वाक|लन',
};
/** English names in full, or respelled where the Indian English voice would go wrong */
const EN = {
  'CSMIA T1': 'Mumbai Airport, Terminal 1',
  'CSMIA T2': 'Mumbai Airport, Terminal 2',
  'NMIA West': 'Navi Mumbai Airport West',
  'NMIA T2': 'Navi Mumbai Airport, Terminal 2',
  'Vikhroli EEH': 'Vikhroli, Eastern Express Highway',
  SEEPZ: 'Seepz',
  'SEEPZ Village': 'Seepz Village',
  'Aarey JVLR': 'Aarey, J V L R',
  'Tikuji-ni-Wadi': 'Tikujini Wadi',
  Bale: 'Baalay',
  'Shil Phata': 'Sheel Phata',
};
const LETTERS = /\b(MIDC|APMC|BKC|MTNL|JVLR|ILFS|ISBT|ESIC|IIT|RTO|TT|CGS|BPT|LP)\b/g;

/** 'डी. एन. नगर' without the stops, at which the voice would pause */
const plain = (name) => name.replace(/\./g, ' ').replace(/\s+/g, ' ').trim();
const english = (name) =>
  EN[name] ||
  name
    .replace(/[()]/g, '')
    .replace(/\.\s*/g, ' ')
    .replace(LETTERS, (w) => [...w].join(' '))
    .trim();

/** @param {{en: string, mr: string, hi: string}} stop @returns {[string, string, string]} its name in the three languages, as said */
export const nameOf = (stop) => [plain(stop.mr), plain(stop.hi), english(stop.en)];

/**
 * Stations with the same name share their clips.
 * @param {object} net public/metro/net.json
 * @returns {{stations: {c: string, names: string[], go: boolean}[], same: Record<string, string>, labels: string[], codes: Record<string, string>, written: Record<string, string[]>}}
 *   go: trains end there, so it is announced as a destination too; codes: station code by English name; written: names as the signs have them
 */
export function places(net) {
  const first = new Map();
  const same = {};
  const codes = {};
  const written = {};
  const labels = new Set(Object.keys(net.lines));
  for (const { stops } of Object.values(net.lines)) {
    stops.forEach((s, i) => {
      labels.add(s.l);
      const names = nameOf(s);
      const key = names.join('|');
      // trains end where a line does, and where it changes its number: 2A and 2B, 7A, 7 and 9, 4 and 4A
      const go = [stops[i - 1], stops[i + 1]].some((near) => near?.l !== s.l);
      const known = first.get(key);
      if (known) {
        same[s.c] = known.c;
        known.go ||= go;
      } else {
        first.set(key, { c: s.c, names, go });
        written[s.c] = [s.mr, s.hi, s.en];
      }
      codes[s.en] ??= known?.c || s.c;
    });
  }
  return { stations: [...first.values()], same, labels: [...labels], codes, written };
}

const asSaid = (text, map) => text.replace(/[\u0900-\u097f]+/g, (w) => map[w] || w);
/** what the voice is given to read: Marathi and Hindi go to a Kannada voice, in its own script */
const toRead = {
  mr: (text) => moved(spoken(asSaid(text, MR)), 'kn'),
  hi: (text) => moved(spoken(hindiVowels(asSaid(text, HI))), 'kn'),
  en: (text) => text,
};

/** @param {object} net @returns {{id: string, lang: 'mr'|'hi'|'en', read: string, hall: boolean}[]} every clip; hall: heard on platforms, in a larger room */
export function script(net) {
  const { stations, labels } = places(net);
  const ids = [
    ...Object.keys(PLAIN).map((id) => [id]),
    ...labels.flatMap((l) => Object.keys(WITH_LINE).map((k) => [`${k}-${l}`])),
    ...Array.from({ length: MOST_MINUTES }, (_, i) => [`m-${i + 1}`]),
    ...stations.flatMap(({ c, names, go }) => Object.keys({ ...WITH_STATION, ...(go && WITH_DESTINATION) }).map((k) => [`${k}-${c}`, names])),
  ];
  return ids.flatMap(([id, names]) => wordsOf(id, names).map((text, k) => ({ id, lang: LANGS[k], read: toRead[LANGS[k]](text), hall: IN_THE_HALL.test(id) })));
}
