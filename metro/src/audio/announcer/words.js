// What the announcers say. The voices are made from these sentences (tools/voice) and the displays show them, so both always agree.
// A clip is a whole sentence with the name spoken in its place; the game only joins clips at full stops.

/** the order in which everything is said */
export const LANGS = ['mr', 'hi', 'en'];

const NUMBERS = {
  mr: ['', 'एक', 'दोन', 'तीन', 'चार', 'पाच', 'सहा', 'सात', 'आठ', 'नऊ', 'दहा', 'अकरा', 'बारा', 'तेरा', 'चौदा', 'पंधरा'],
  hi: ['', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ', 'दस', 'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पंद्रह'],
};
const LETTERS = { A: ' ए', B: ' बी' };
/** the longest wait that is announced, in minutes */
export const MOST_MINUTES = 15;

/** @param {string} label such as '7A', @returns {[string, string, string]} as it is said in the three languages */
export function lineWords(label) {
  const letter = label.replace(/\d+/, '');
  const n = parseInt(label, 10);
  return [NUMBERS.mr[n] + (LETTERS[letter] || ''), NUMBERS.hi[n] + (LETTERS[letter] || ''), `${n}${letter && ` ${letter}`}`];
}
const minutes = (n) => [n === 1 ? 'एका मिनिटात' : `${NUMBERS.mr[n]} मिनिटांत`, `${NUMBERS.hi[n]} मिनट`, `${n} minute${n > 1 ? 's' : ''}`];
const closing = (name, word) => (name.endsWith(word) ? name : `${name} ${word}`);

/** sentences with a station's name in them, by the letter their clips begin with */
export const WITH_STATION = {
  n: (mr, hi, en) => [`पुढील स्थानक, ${mr}.`, `अगला स्टेशन, ${hi}.`, `Next station, ${en}.`],
  a: (mr, hi, en) => [`${closing(mr, 'स्थानक')}.`, `${closing(hi, 'स्टेशन')}.`, `This is ${en}.`],
};
/** the same for stations where trains end */
export const WITH_DESTINATION = {
  d: (mr, hi, en) => [`फलाटावर येणारी गाडी, ${mr} येथे जाईल.`, `प्लेटफ़ॉर्म पर आने वाली गाड़ी, ${hi} जाएगी.`, `The train now arriving is for ${en}.`],
  g: (mr, hi, en) => [`पुढील गाडी, ${mr} येथे जाईल.`, `अगली गाड़ी, ${hi} जाएगी.`, `The next train is for ${en}.`],
  t: (mr, hi, en) => [`ही गाडी, ${mr} येथे जाईल.`, `यह गाड़ी, ${hi} जाएगी.`, `This train is for ${en}.`],
};
export const WITH_LINE = {
  i: (mr, hi, en) => [`मार्गिका ${mr} साठी, येथे गाडी बदला.`, `लाइन ${hi} के लिए, यहाँ गाड़ी बदलें.`, `Change here for Line ${en}.`],
  k: (mr, hi, en) => [`तसेच मार्गिका ${mr} साठी.`, `और लाइन ${hi} के लिए.`, `And for Line ${en}.`],
  w: (mr, hi, en) => [`मुंबई मेट्रो मार्गिका ${mr} वर, आपले स्वागत आहे.`, `मुंबई मेट्रो लाइन ${hi} में, आपका स्वागत है.`, `Welcome to Mumbai Metro Line ${en}.`],
};
const WITH_MINUTES = { m: (mr, hi, en) => [`ती ${mr} येईल.`, `वह ${hi} में आएगी.`, `It will arrive in ${en}.`] };

export const PLAIN = {
  left: ['दरवाजे डाव्या बाजूला उघडतील.', 'दरवाज़े बाईं ओर खुलेंगे.', 'Doors will open on the left.'],
  right: ['दरवाजे उजव्या बाजूला उघडतील.', 'दरवाज़े दाईं ओर खुलेंगे.', 'Doors will open on the right.'],
  closing: ['दरवाजे बंद होत आहेत. कृपया दरवाजांपासून दूर राहा.', 'दरवाज़े बंद हो रहे हैं. कृपया दरवाज़ों से दूर रहें.', 'Doors are closing. Please stand clear of the doors.'],
  last: ['हे शेवटचे स्थानक आहे. कृपया सर्व प्रवाशांनी उतरावे.', 'यह अंतिम स्टेशन है. कृपया सभी यात्री उतर जाएँ.', 'This is the last station. Please leave the train.'],
  turn: ['ही गाडी येथून परत जाईल. कृपया गाडीत चढू नका.', 'यह गाड़ी यहाँ से वापस जाएगी. कृपया गाड़ी में न चढ़ें.', 'This train turns back here. Please do not board.'],
  yellow: ['कृपया पिवळ्या रेषेच्या मागे उभे राहा.', 'कृपया पीली रेखा के पीछे खड़े रहें.', 'Please stand behind the yellow line.'],
  gap: ['कृपया अंतराकडे लक्ष द्या.', 'कृपया दूरी का ध्यान रखें.', 'Please mind the gap.'],
  delay: ['गाडीला थोडा विलंब होत आहे. आम्ही दिलगीर आहोत.', 'गाड़ी में थोड़ी देरी हो रही है. हमें खेद है.', 'This train is held for a short while. We are sorry for the delay.'],
  crowd: ['कृपया आधी प्रवाशांना उतरू द्या, मग गाडीत चढा.', 'कृपया पहले यात्रियों को उतरने दें, फिर गाड़ी में चढ़ें.', 'Please let passengers off first, then board the train.'],
};
/** clips that sound through the loudspeakers of a station, not of the train */
export const IN_THE_HALL = /^([dgm]-|yellow$)/;

/**
 * The words of a clip.
 * @param {string} id such as 'n-GHK', 'i-7A', 'm-3', 'gap'
 * @param {[string, string, string]} [name] the station's name in the three languages, for the clips that have one in them
 * @returns {[string, string, string] | null}
 */
export function wordsOf(id, name) {
  if (PLAIN[id]) return PLAIN[id];
  const [kind, what] = [id[0], id.slice(2)];
  if (WITH_LINE[kind]) return WITH_LINE[kind](...lineWords(what));
  if (WITH_MINUTES[kind]) return WITH_MINUTES[kind](...minutes(+what));
  const say = WITH_STATION[kind] || WITH_DESTINATION[kind];
  return say && name ? say(...name) : null;
}
