// Marathi and Hindi written the way they are spoken, in a script the voices of this Mac read letter by letter.
// The Mac's Hindi voice, Lekha, says ट like त, ठ like थ, ण like न and ड़ like र; its Kannada and Telugu voices keep them all apart, and have ळ as well.
// Those scripts have the same letters in the same order, so the words are only moved over. They write every vowel that is heard,
// so the short a that Marathi and Hindi write but do not say (नगर is "nagar", not "nagara") is taken out first.

const VIRAMA = '्';
const BLOCK = { kn: 0x0c80, te: 0x0c00 };
const NUKTA = '\u093c';
const CONSONANT = /[\u0915-\u0939]/;
const SIGN = /[ा-ौॅॉॆॊ]/; // vowel signs

/** letters that the southern scripts lack, by the nearest sound they have; the text has been taken apart (NFD), so a dotted letter is two signs */
const SPELL = [
  [/([\u0915-\u0917\u0921\u0922\u092b])\u093c/g, '$1'], // क़ ख़ ग़ ड़ ढ़ फ़: only ज़ keeps its dot
  [/ज्ञ/g, 'द्न्य'],
  [/व्ह/g, 'व'], // how Marathi writes an English v
  [/ांव/g, 'ाव'], // the nasal of गांव would come out as an m
  [/ऍ|अॅ/g, 'ॲ'],
  [/ऑ/g, 'आ'],
  [/ॉ/g, 'ा'],
  [/ँ/g, 'ं'],
  [/ं(?![\u0900-\u097f|])/g, ''], // में, हैं: the southern voices would end them on an m, so the nasal is left out
];

/** @param {string} word Devanagari, @returns {{on: string, v: string, tail: string}[]} opening consonants, vowel ('a' for the short one that is not written), nasal */
function syllables(word) {
  const out = [];
  let on = '';
  for (let i = 0; i < word.length; i++) {
    const c = word[i];
    if (CONSONANT.test(c)) {
      on += c;
      if (word[i + 1] === NUKTA) on += word[++i];
      const next = word[i + 1];
      if (next === VIRAMA) {
        on += VIRAMA;
        i++;
        if (i === word.length - 1) out.push({ on, v: '', tail: '' });
      } else {
        const sign = next && SIGN.test(next);
        out.push({ on, v: sign ? next : 'a', tail: '' });
        if (sign) i++;
        on = '';
      }
    } else if (/[ंः]/.test(c) && out.length) out[out.length - 1].tail += c;
    else out.push({ on: '', v: c, tail: '' });
  }
  return out;
}
const single = (s) => s.on && !s.on.includes(VIRAMA);
/** after a group that is hard to end a word on (केंद्र, पूर्व, लक्ष) the short a is said after all */
const endsOpen = ({ on }) => on.includes(VIRAMA) && (/[रयवष]$/.test(on) || (/[लमन]$/.test(on) && !on.startsWith('र')));

/** takes out the short a's that are not said: the last one, then every one between two sounded syllables, from the back */
function hush(units) {
  const u = units.map((s) => ({ ...s }));
  const last = u.length - 1;
  if (last > 0 && u[last].v === 'a' && !u[last].tail && !endsOpen(u[last])) u[last].v = '';
  for (let i = last - 1; i > 0; i--) {
    if (u[i].v !== 'a' || u[i].tail || !single(u[i])) continue;
    if (u[i - 1].v && u[i + 1].v && single(u[i + 1])) u[i].v = '';
  }
  return u;
}
const spell = (u) => u.map(({ on, v, tail }) => on + (v === 'a' ? '' : v || (on.endsWith(VIRAMA) ? '' : VIRAMA)) + tail).join('');

/**
 * Devanagari with every silent short a taken out.
 * '|' in a word stands where two words have grown together (जुई|नगर): each part is treated by itself, and the first short a of a part is always said.
 * @param {string} text @returns {string}
 */
export function spoken(text) {
  const plain = SPELL.reduce((t, [a, b]) => t.replace(a, b), text.normalize('NFD'));
  return plain.replace(/[\u0900-\u0963\u0970-\u097f|]+/g, (word) =>
    word
      .split('|')
      .map((part) => spell(hush(syllables(part))))
      .join(''),
  );
}

/** Hindi says है and और with one open vowel where Marathi and the southern scripts have two in a row */
export const hindiVowels = (text) => text.replace(/ऐ/g, 'ऎ').replace(/ै/g, 'ॆ').replace(/औ/g, 'ऒ').replace(/ौ/g, 'ॊ');

/** @param {string} text Devanagari as spoken, @param {'kn'|'te'} script @returns {string} */
export function moved(text, script) {
  return text
    .replace(/ॲ/g, script === 'kn' ? 'आ्या' : 'या')
    .replace(/ॅ/g, `${VIRAMA}या`)
    .replace(/[\u0901-\u0963]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x0900 + BLOCK[script]));
}
