// How loud every part of the train's sound is, from what the train is doing and where the listener stands. Pure numbers, no audio.

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => {
  const k = clamp((v - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const TOP = 80 / 3.6; // m/s
const OUTSIDE = 9; // metres from the train at which it is half as loud
const SQUEAL = [1 / 420, 1 / 130]; // curves, 1/m, between which the flanges begin to sing

/** The places: how much of each bed, of the motors and of the machines comes through. */
const PLACES = {
  cab: { saloon: 0.2, cruise: 0.42, tunnel: 0.5, beside: 0, motor: 0.55, air: 0.13, cut: 2600, knock: 0.8, hall: 0.12, door: 0.35, speech: 0.5 },
  saloon: { saloon: 0.4, cruise: 0.4, tunnel: 0.62, beside: 0, motor: 0.9, air: 0.2, cut: 4200, knock: 0.85, hall: 0.2, door: 1, speech: 1 },
  out: { saloon: 0, cruise: 0.12, tunnel: 0.25, beside: 1.5, motor: 1.25, air: 0.05, cut: 7000, knock: 1, hall: 0.42, door: 0.6, speech: 0.16 },
};

/** a small number of its own for every train, so that no two sound quite alike @param {string} id @returns {number[]} four numbers -1..1 */
export function character(id) {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return [0, 8, 16, 24].map((s) => (((h >>> s) & 255) / 127.5 - 1) * 1);
}
/** the loudest of the trains that are passing: near and fast @param {{d: number, v: number}[]} [others] @returns {number} 0..1 */
export function passing(others) {
  let most = 0;
  for (const { d, v } of others || []) most = Math.max(most, Math.min(1.1, Math.abs(v) / 18) ** 1.3 / (1 + (Math.abs(d) / 9) ** 2));
  return most;
}

/**
 * @param {object} s the state given to MetroSound.update @param {{air: number}} voice of the rake
 * @param {object} [o] written over and returned
 * @returns {{saloon: number, cruise: number, tunnel: number, beside: number, motor: number, gear: number, air: number, cut: number, knock: number, hall: number, street: number, rain: number,
 *   pass: number, press: number, squeal: number, friction: number, door: number, speech: number}} gains; cut in Hz
 */
export function mix(s, voice, o = {}) {
  const place = PLACES[s.inside] || PLACES.out;
  const v = Math.abs(s.v || 0);
  const k = v / TOP;
  const roll = Math.min(1.5, k ** 1.45) * (0.94 + 0.1 * clamp(s.load || 0, 0, 1.2));
  const bore = s.kind === 'bore' ? 1 : 0;
  const open = Math.max(s.doors?.left || 0, s.doors?.right || 0);
  const outside = s.inside === 'out';
  const away = outside ? 1 / (1 + ((s.gap ?? s.camDist ?? 6) / OUTSIDE) ** 1.7) : 1;
  const heavy = clamp(-(s.notch || 0));

  o.saloon = roll * place.saloon * (bore ? 0.8 : 1);
  o.cruise = roll * place.cruise * (bore ? 0.55 : 1);
  o.tunnel = Math.min(1.4, k ** 1.6) * place.tunnel * (bore ? 1 : 0.1);
  o.beside = roll * place.beside * away;
  o.cut = place.cut * (0.22 + 0.78 * smooth(0, 1, k)) * (bore ? 1.15 : 1);
  o.motor = place.motor * away;
  o.gear = place.motor * away * Math.min(1, k * 1.3);
  o.air = place.air * (voice.air / 0.5) * away;
  o.knock = place.knock * away;
  o.hall = s.station ? place.hall * (bore ? 1 : 0.6) * (outside ? 1 : 0.35 + 1.3 * open) : 0;
  o.street = bore ? 0 : (s.street || 0) * (outside ? 0.4 : 0.05 + 0.2 * open);
  o.rain = bore ? 0 : (s.rain || 0) * (outside ? 0.2 : 0.11);
  o.pass = passing(s.others) * (outside ? 0.9 : bore ? 0.6 : 0.42);
  o.press = bore * (outside ? 0.1 : 1) * k ** 2 * 0.3 * (1 + 2.2 * passing(s.others));
  o.squeal = smooth(SQUEAL[0], SQUEAL[1], Math.abs(s.curve || 0)) * smooth(2, 7, v) * (1 - 0.5 * smooth(14, 22, v)) * (outside ? 0.8 * away : 0.4);
  // the discs take over as the motors let go, and ease off just before the train stands
  o.friction = heavy * (1 - smooth(0.9, 2.8, v)) * smooth(0.04, 0.6, v) * (outside ? away : 0.6);
  o.door = place.door * away;
  o.speech = outside ? place.speech * (0.3 + open) * away : place.speech;
  return o;
}
