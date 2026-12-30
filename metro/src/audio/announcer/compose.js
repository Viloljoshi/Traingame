// Turns something that happens on the line into the clips to play, language by language. Pure, so it can be tested without a sound card.
import { LANGS, MOST_MINUTES, PLAIN, wordsOf } from './words.js';

/**
 * @typedef {Object} VoiceIndex public/metro/audio/voice/index.json
 * @property {Record<string, [string, string, string]>} names of every station by code: Marathi, Hindi, English
 * @property {Record<string, string>} codes station code by English name
 * @property {Record<string, string>} same stations that share the clips of another with the same name
 * @property {string[]} go stations that are announced as destinations
 * @property {Record<string, string>} lines line number by name ('Aqua Line': '3')
 * @property {string[]} labels lines that have clips
 * @property {string[]} missing clips that could not be made, as 'mr/n-GHK'
 */

/** @param {VoiceIndex} index @param {object | string | null} stop a stop of sim/line.js, its code or its English name @returns {string | null} the code its clips go by */
export function codeOf(index, stop) {
  if (!stop) return null;
  const code = typeof stop === 'string' ? stop : stop.c;
  const own = index.same[code] || code;
  if (index.names[own]) return own;
  return index.codes[typeof stop === 'string' ? stop : stop.en] || null;
}
/** @param {VoiceIndex} index @param {string | {l?: string, id?: string, name?: string, stop?: {l: string}} | null} line its label or name, a line, or a pair {line, stop} of sim/line.js interchanges @returns {string | null} its label */
export function labelOf(index, line) {
  if (!line) return null;
  const said = typeof line === 'object' ? [line.stop?.l, line.l, line.id, line.name, line.line?.id] : [line];
  for (const x of said.filter(Boolean).map(String)) {
    const label = index.lines[x] || x.replace(/^line\s*/i, '').toUpperCase();
    if (index.labels.includes(label)) return label;
  }
  return null;
}

const SIDES = ['left', 'right'];
const MOST_CHANGES = 3; // more lines than this in one breath would not be remembered

function changes(index, { change, interchange }) {
  const labels = [...new Set((change || interchange || []).map((l) => labelOf(index, l)).filter(Boolean))];
  return labels.slice(0, MOST_CHANGES).map((label, i) => `${i ? 'k' : 'i'}-${label}`);
}
function platform({ stop, dest, mins }, to) {
  const n = Math.round(mins || 0);
  if (n < 1) return [to('d', dest), 'yellow'];
  return [to('g', dest), n <= MOST_MINUTES ? `m-${n}` : null];
}

/** sentences of every event; `about` makes one about a station, `to` one about a destination */
export const EVENTS = {
  welcome: (d, { label, to }) => [label && `w-${label}`, to('t', d.dest)],
  next: (d, { index, about }) => [about('n', d.stop), SIDES.includes(d.doors) && d.doors, ...changes(index, d)],
  arriving: (d, { about }) => [about('a', d.stop), SIDES.includes(d.side) && d.side],
  terminus: (d, { about }) => [about('a', d.stop), 'last'],
  stop: () => ['gap'],
  mind: () => ['gap'],
  turn: () => ['turn'],
  reversed: (d, { to }) => [to('t', d.dest)],
  doors: (d) => [!d.open && 'closing'],
  platform: (d, { to }) => platform(d, to),
  delay: () => ['delay'],
  crowd: () => ['crowd'],
};

/**
 * What is to be said: always Marathi, then Hindi, then English.
 * @param {VoiceIndex} index @param {string} event @param {object} [data] {line, stop, dest, side, last, change, mins}
 * @returns {{parts: {lang: string, clips: string[], text: string}[], missing: string[]}} missing: what there is no clip for; it stays unsaid
 */
export function compose(index, event, data = {}) {
  const missing = [];
  const about = (kind, stop) => {
    const code = codeOf(index, stop);
    if (!code) missing.push(`${kind}-${stop?.en || stop || '?'}`);
    return code && `${kind}-${code}`;
  };
  const to = (kind, dest) => {
    if (!dest) return null;
    const code = codeOf(index, dest);
    if (code && index.go.includes(code)) return `${kind}-${code}`;
    missing.push(`${kind}-${code || dest.en || dest}`);
    return null;
  };
  const make = EVENTS[event];
  if (!make) return { parts: [], missing };
  const ids = make(data, { index, about, to, label: labelOf(index, data.line) }).filter(Boolean);
  const parts = LANGS.map((lang, k) => {
    const clips = ids.filter((id) => !index.missing.includes(`${lang}/${id}`) || (missing.push(`${lang}/${id}`), false));
    const text = clips.map((id) => (PLAIN[id] || wordsOf(id, index.names[id.slice(2)]))[k]).join(' ');
    return { lang, clips, text };
  });
  return { parts: parts.filter((p) => p.clips.length), missing };
}
