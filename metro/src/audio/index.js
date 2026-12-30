// The metro's sound as the page uses it.
import { Announcer } from './announcer.js';
import { MetroSound } from './sound.js';

const BASE = 'metro/audio/'; // relative to the page, which may be served from a sub-folder

/**
 * @param {(line: {lang: 'mr'|'hi'|'en', text: string} | null) => void} [onLine] told what is being announced, one language after the other, and null at the end
 * @returns {{sound: MetroSound, voice: Announcer}}
 */
export function makeSound(onLine) {
  const sound = new MetroSound(null, { base: BASE });
  const voice = new Announcer(sound, { base: BASE });
  if (onLine) voice.onLine(onLine);
  return { sound, voice };
}
