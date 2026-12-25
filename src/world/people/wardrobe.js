// Who is about: a crowd of 1024 different commuters, made once. Each has a build, a skin, hair, clothes and something to carry.
import { rng } from '../../sim/random.js';

/** colours by place in the list; the shader looks them up */
export const CLOTH = [
  '#eceae3', // 0 white
  '#c3d3e6', // 1 office blue
  '#8fb0d0',
  '#e9dfc6', // 3 cream
  '#d9c9d6', // 4 pale pink
  '#9aa1a6', // 5 grey
  '#25344f', // 6 navy
  '#5e1f2a', // 7 maroon
  '#4d5a36', // 8 olive
  '#c08a2c', // 9 mustard
  '#1c1e22', // 10 black
  '#2f6b4f', // 11 bottle green
  '#b8372e', // 12 red
  '#d9713a', // 13 orange
  '#c23b78', // 14 rani pink
  '#1d7f86', // 15 teal
  '#6b3f8a', // 16 purple
  '#e3b93a', // 17 haldi yellow
  '#2d58a6', // 18 royal blue
  '#e79c86', // 19 peach
  '#7fb069', // 20 parrot green
  '#8c5a3c', // 21 brown
  '#34363b', // 22 charcoal
  '#23262d', // 23 near-black trousers
  '#6d6a58', // 24 khaki
  '#3b4f73', // 25 denim
  '#6f86a3', // 26 washed denim
  '#4a3a30', // 27 coffee
  '#dcd3bd', // 28 off-white pyjama
  '#7c8288', // 29 steel
  '#a5c4d8', // 30 school blue
  '#e8e8ee', // 31 bright white
];
export const SKIN = ['#a06a46', '#8a563a', '#b27c54', '#7a4a30', '#c08e66', '#a37050', '#6b4029', '#cb9c78'];

export const KIND = { shirt: 0, tee: 1, kurta: 2, sari: 3, salwar: 4, boy: 5, girl: 6, kurti: 7 };
const HAIR = { short: 0, bald: 1, bun: 2, tail: 3, cap: 4 };
export const BAG = { none: 0, back: 1, front: 2, sling: 3, hand: 4 };
/** what somebody does with their hands while waiting */
export const HABIT = { still: 0, phone: 1, folded: 2, straps: 3, hips: 4 };

const OFFICE = [0, 1, 1, 2, 3, 4, 5, 0, 31, 2, 9, 7];
const TEES = [6, 7, 8, 9, 10, 11, 12, 15, 5, 22, 18, 13, 10, 6];
const BRIGHT = [7, 9, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 14, 12];
const TROUSERS = [22, 23, 6, 24, 27, 23, 22, 21];
const JEANS = [25, 26, 25, 23, 10, 24];
const COUNT = 1024;
/** everybody up to here is a man, the women follow, school children are at the end */
const MEN = 640;
const WOMEN = 960;
export const FIELDS = 5; // size and the four numbers of `dress`
export const FOLK = { data: new Float32Array(COUNT * FIELDS), habit: new Uint8Array(COUNT), bag: new Uint8Array(COUNT), pace: new Float32Array(COUNT) };

function man(R, pick) {
  const x = R();
  const kind = x < 0.6 ? KIND.shirt : x < 0.9 ? KIND.tee : KIND.kurta;
  const top = kind === KIND.shirt ? pick(OFFICE) : kind === KIND.tee ? pick(TEES) : pick([0, 3, 31, 28, 1, 8]);
  const low = kind === KIND.shirt ? pick(TROUSERS) : kind === KIND.tee ? pick(JEANS) : 28;
  const h = R();
  const hair = h < 0.1 ? HAIR.bald : kind === KIND.kurta && h > 0.6 ? HAIR.cap : HAIR.short;
  const b = R();
  const bag = b < 0.3 ? BAG.back : b < 0.5 ? BAG.front : b < 0.62 ? BAG.sling : b < 0.74 ? BAG.hand : BAG.none;
  const print = kind === KIND.shirt ? [0, 0, 1, 1, 2, 2, 0][Math.floor(R() * 7)] : kind === KIND.tee && R() < 0.25 ? 3 : 0;
  return { kind, top, low, hair, grey: R() < 0.16, long: kind === KIND.kurta || (kind === KIND.shirt && R() < 0.55), bag, print, tall: 1.6 + (R() + R()) * 0.11 };
}
function woman(R, pick) {
  const x = R();
  const kind = x < 0.34 ? KIND.sari : x < 0.72 ? KIND.salwar : KIND.kurti;
  const b = R();
  return {
    kind,
    top: pick(BRIGHT),
    low: kind === KIND.kurti ? pick(JEANS) : pick(BRIGHT),
    hair: kind === KIND.sari ? HAIR.bun : R() < 0.25 ? HAIR.bun : HAIR.tail,
    grey: kind === KIND.sari && R() < 0.2,
    long: kind === KIND.salwar && R() < 0.4,
    bag: b < 0.62 ? BAG.sling : b < 0.74 ? BAG.back : b < 0.84 ? BAG.hand : BAG.none,
    print: R() < 0.55 ? 4 : 0,
    tall: 1.47 + (R() + R()) * 0.095,
  };
}
function child(R) {
  const girl = R() < 0.5;
  return {
    kind: girl ? KIND.girl : KIND.boy,
    top: R() < 0.7 ? 31 : 30,
    low: R() < 0.6 ? 6 : 5,
    hair: girl ? HAIR.tail : HAIR.short,
    grey: false,
    long: false,
    bag: BAG.back,
    print: 0,
    tall: 1.38 + R() * 0.2,
  };
}
function dressAll() {
  const R = rng(1887);
  const pick = (list) => list[Math.floor(R() * list.length)];
  for (let i = 0; i < COUNT; i++) {
    const w = i < MEN ? man(R, pick) : i < WOMEN ? woman(R, pick) : child(R);
    const o = i * FIELDS;
    const q = R();
    const habit =
      w.bag === BAG.hand && q < 0.6
        ? HABIT.still
        : q < 0.42
          ? HABIT.phone
          : q < 0.56
            ? HABIT.folded
            : q < 0.66 && w.bag === BAG.back
              ? HABIT.straps
              : q < 0.7
                ? HABIT.hips
                : HABIT.still;
    const skin = Math.floor(R() * SKIN.length);
    FOLK.data[o] = w.tall / 1.7;
    FOLK.data[o + 1] = w.kind + w.hair * 8 + (w.grey ? 64 : 0) + (w.long ? 256 : 0);
    FOLK.data[o + 2] = w.top + w.low * 32 + skin * 1024 + w.print * 8192;
    FOLK.data[o + 3] = w.bag + (habit === HABIT.phone ? 8 : 0) + pick([10, 22, 6, 21, 7, 8, 10, 24, 9]) * 32;
    FOLK.data[o + 4] = R();
    FOLK.habit[i] = habit;
    FOLK.bag[i] = w.bag;
    FOLK.pace[i] = 1.05 + R() * 0.5 - (w.kind === KIND.sari ? 0.15 : 0);
  }
}
dressAll();

/** a person for a number 0..1; `who` narrows it down: 'men', 'women', or anybody (the usual mix of a Mumbai platform) */
export function someone(u, who) {
  const k = Math.max(0, Math.min(0.99999, u));
  if (who === 'men') return Math.floor(k * MEN);
  if (who === 'women') return MEN + Math.floor(k * (WOMEN - MEN));
  return Math.floor(k * COUNT);
}
export const isWoman = (who) => who >= MEN && who < WOMEN;
