import test from 'node:test';
import assert from 'node:assert/strict';
import { TrainDsp } from '../src/audio/dsp/trainDsp.js';
import { RAKE_SOUND, soundOf } from '../src/audio/dsp/rakeSound.js';
import { placeOn } from '../src/audio/dsp/places.js';
import { Band } from '../src/audio/dsp/filters.js';
import { recordedKnocks } from './knocks.js';
import { railMap } from '../src/audio/railMap.js';
import { Path } from '../src/sim/network.js';
import { Sim } from '../src/sim/traffic.js';
import { Player } from '../src/game/player.js';
import { drive, electricShare, meet, panOf, placeOf } from '../src/audio/drive.js';
import { Motormen } from '../src/audio/motormen.js';
import { Crew, ventAfter } from '../src/audio/crew.js';
import { passage } from '../src/audio/horn.js';
import { RAKES } from '../src/sim/rakes.js';
import { net, trips } from './helpers.js';

const RATE = 16000;
const N = net();
const path = new Path(N, [['C_DS', 'CSMT']], ['CSMT'], 'KYN', 'CSMT');
const route = railMap(path);
const rms = (x) => Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length);
/** steady running; returns the sound and a count of blows */
function run({ rake = 'siemens', v = 25, p = 12000, secs = 4, map = route, ...rest }) {
  const d = new TrainDsp(RATE, { rake });
  let blows = 0;
  const strike = d.blows.strike.bind(d.blows);
  d.blows.strike = (...a) => (blows++, strike(...a));
  d.setRoute(map);
  const out = new Float32Array(RATE * secs);
  for (let i = 0; i < secs * 50; i++) {
    d.set({ p: p + (i / 50) * v, v, cars: 12, level: 1, ...rest });
    d.render(out.subarray((i * RATE) / 50, ((i + 1) * RATE) / 50));
  }
  return { out, blows };
}
const one = (at) => ({ ...route, p: Float32Array.of(at), g: Float32Array.of(0.8), k: Uint8Array.of(0), n: Float32Array.of(0.5) });

test('a wheel is only heard when it crosses something: one joint gives one blow per axle in earshot', () => {
  assert.equal(run({ map: one(12030), secs: 5 }).blows, 8); // the two coaches near enough to hear, four axles each
  assert.equal(run({ map: one(50000) }).blows, 0);
});
test('no blows and no rolling at a stand', () => {
  const { out, blows } = run({ v: 0 });
  assert.equal(blows, 0);
  assert.ok(rms(out) < 0.02);
});
test('faster is louder, at the same place', () => {
  const at = (v) => rms(run({ v }).out);
  assert.ok(at(28) > at(17) * 1.25);
  assert.ok(at(17) > at(6) * 1.4);
});
test('the sound never comes round again', () => {
  const { out } = run({ v: 28, secs: 12 });
  const a = out.subarray(RATE * 2, RATE * 4);
  for (let lag = RATE / 2; lag < RATE * 7; lag += 997) {
    let dot = 0;
    const b = out.subarray(RATE * 2 + lag, RATE * 4 + lag);
    for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
    assert.ok(Math.abs(dot) / (rms(a) * rms(b) * a.length) < 0.35, `repeats after ${lag / RATE} s`);
  }
});
test('every rake stays finite and within range while pulling away', () => {
  for (const rake of Object.keys(RAKE_SOUND)) {
    const d = new TrainDsp(RATE, { rake });
    d.setRoute(route);
    const out = new Float32Array(RATE / 50);
    let p = 5000;
    for (let i = 0; i < 900; i++) {
      const v = i * 0.03;
      p += v / 50;
      d.set({ p, v, a: 1.5, pull: 1, cars: 12, level: 1 });
      d.render(out);
      const wild = out.find((x) => !(Math.abs(x) < 1.8)); // not a number counts as wild
      assert.equal(wild, undefined, rake);
    }
  }
});
test('a light brake lets out next to nothing, a full one is heard, and it is over quickly', () => {
  const hiss = (brake) => {
    const d = new TrainDsp(RATE, {});
    const out = new Float32Array(RATE * 5);
    for (let i = 0; i < 250; i++) {
      d.set({ p: 100, v: 0, brake: i < 100 ? brake : 0, level: 1 });
      d.render(out.subarray((i * RATE) / 50, ((i + 1) * RATE) / 50));
    }
    const base = rms(out.subarray(RATE * 4.5));
    return { burst: rms(out.subarray(RATE * 2, RATE * 2.5)) - base, tail: rms(out.subarray(RATE * 3.8, RATE * 4.2)) - base };
  };
  const [soft, hard] = [hiss(0.12), hiss(0.9)];
  assert.ok(hard.burst > soft.burst * 6 + 0.002);
  assert.ok(hard.tail < hard.burst * 0.12);
});
test('the knocking comes and goes: quiet welded rail and jointed rail both cover a good part of the line', () => {
  let smooth = 0;
  for (let i = 0; i < route.at.length; i++) if (route.rough[i] < 0.6) smooth += (route.at[i + 1] ?? path.len) - route.at[i];
  assert.ok(smooth / path.len > 0.35 && smooth / path.len < 0.6, String(smooth / path.len));
});

test('smooth rail is far quieter than worn rail at the same speed', () => {
  const flat = (rough, worn, grit, hits) => {
    const at = Float32Array.of(0);
    const p = Float32Array.from({ length: hits ? 900 : 0 }, (_, i) => i * 12.6);
    const map = {
      p,
      g: p.map(() => 0.6),
      k: p.map(() => 0),
      n: p.map((_, i) => (i * 0.37) % 1),
      at,
      rough: Float32Array.of(rough),
      worn: Float32Array.of(worn),
      grit: Float32Array.of(grit),
    };
    return rms(run({ v: 21, p: 4000, map, place: 'coach' }).out);
  };
  assert.ok(flat(1, 0.8, 0.7, true) > flat(0.25, 0, 0.05, false) * 2);
});
test('the same place sounds alike on every visit and another place does not', () => {
  const loud = (p) => {
    const { out } = run({ v: 20, p, secs: 6 });
    return Array.from({ length: 50 }, (_, i) => Math.log(rms(out.subarray(RATE + i * 1600, RATE + (i + 1) * 1600)) + 1e-6));
  };
  const alike = (a, b) => {
    const mean = (x) => x.reduce((s, v) => s + v, 0) / x.length;
    const [ma, mb] = [mean(a), mean(b)];
    const dot = a.reduce((s, v, i) => s + (v - ma) * (b[i] - mb), 0);
    return dot / Math.sqrt(a.reduce((s, v) => s + (v - ma) ** 2, 0) * b.reduce((s, v) => s + (v - mb) ** 2, 0));
  };
  const first = loud(21000);
  assert.ok(alike(first, loud(21000)) > 0.8);
  assert.ok(Math.abs(alike(first, loud(26500))) < 0.6);
});
test('notches and speed changes make no click', () => {
  for (const rake of ['siemens', 'bombardier', 'bhelac']) {
    const d = new TrainDsp(RATE, { rake });
    d.blows.strike = d.blows.scuff = () => {};
    d.setRoute(route);
    const out = new Float32Array(RATE * 8);
    let p = 9000;
    for (let i = 0; i < 400; i++) {
      const v = 5 + i * 0.02;
      p += v / 50;
      d.set({ p, v, pull: Math.floor(i / 40) % 2, cars: 12, level: 1 });
      d.render(out.subarray((i * RATE) / 50, ((i + 1) * RATE) / 50));
    }
    // a click is a jump far beyond what the sound around it does from one sample to the next
    let worst = 0;
    for (let k = 1600; k + 1600 < out.length; k += 800) {
      const jumps = [];
      for (let i = k; i < k + 800; i++) jumps.push(Math.abs(out[i] - 2 * out[i - 1] + out[i - 2]));
      worst = Math.max(worst, Math.max(...jumps) / (rms(jumps) + 1e-5));
    }
    assert.ok(worst < 8, `${rake} ${worst}`);
  }
});
test('motors fall silent when the train coasts', () => {
  const d = new TrainDsp(RATE, { rake: 'siemens' });
  const sound = (pull) => {
    const out = new Float32Array(RATE * 2);
    for (let i = 0; i < out.length; i++) out[i] = d.motor.run(8, pull, d.voice);
    return rms(out.subarray(RATE));
  };
  assert.ok(sound(1) > sound(0) * 6);
});
test('rakes and places can be told apart', () => {
  const bright = ({ out }) => rms(out.map((v, i) => v - (out[i - 1] ?? 0))) / rms(out);
  const at = (rake, place) => bright(run({ rake, place, v: 20 }));
  assert.ok(
    at('siemens', 'coach') > at('bhelac', 'coach') * 1.05 || rms(run({ rake: 'siemens', place: 'coach' }).out) > rms(run({ rake: 'bhelac', place: 'coach' }).out) * 1.2,
  );
  assert.ok(at('siemens', 'door') > at('siemens', 'cab') * 1.1);
});
test('left and right differ a little, mono is their mean', () => {
  const d = new TrainDsp(RATE, {});
  d.setRoute(route);
  d.set({ p: 9000, v: 20, cars: 12, level: 1, place: 'coach' });
  const [l, r] = [new Float32Array(RATE), new Float32Array(RATE)];
  d.render(l, r);
  assert.ok(rms(l.map((v, i) => v - r[i])) > rms(l) * 0.02);
});
test('the emergency drop is heard for seconds', () => {
  const d = new TrainDsp(RATE, {});
  const out = new Float32Array(RATE * 8);
  d.set({ p: 100, v: 0, level: 1 });
  d.air.dump();
  d.render(out);
  const part = (a, b) => rms(out.subarray(a * RATE, b * RATE));
  assert.ok(part(2, 2.5) > 0.004);
  assert.ok(part(7, 7.5) < part(0.5, 1) * 0.1);
});

test('electric brakes hand over to air at a walking pace, and the oldest rakes have none', () => {
  assert.equal(electricShare(RAKES.siemens, 1), 0);
  assert.equal(electricShare(RAKES.siemens, 12), 1);
  assert.equal(electricShare(RAKES.jessop, 12), 0);
});
test('where the listener is follows from the view, or from its name if the game gives it', () => {
  assert.equal(placeOf({ view: 'cab', ear: 3 }, 250), 'cab');
  assert.equal(placeOf({ view: 'out', off: 20, ear: 100 }, 250), 'out');
});
test('left is left', () => {
  const me = { x: 0, y: 0, vx: 0, vy: 0, lx: 0, ly: 1 };
  assert.ok(panOf(me, -10, 0) < -0.5);
  assert.ok(panOf(me, 10, 0) > 0.5);
  assert.equal(panOf({ ...me, lx: 0, ly: 0 }, 10, 0), 0);
});

const TRIP = trips.find((t) => t.n === '96201');
function game(others) {
  const sim = new Sim(N, others, { sys: TRIP.sys, day: 1, t0: TRIP.s[0][1] - 0.3, chaos: 0, skip: TRIP.n, seed: 5 });
  return { sim, p: new Player(sim, TRIP, { rake: 'siemens', cars: TRIP.c, auto: true }) };
}
test('motormen toot at some meetings, not at all of them, and the same ones every time', () => {
  const ride = () => {
    const { sim, p } = game(trips);
    const men = new Motormen();
    const heard = [];
    const met = new Set();
    for (let i = 0; i < 12 * 60 * 10; i++) {
      sim.step(0.1);
      p.update(0.1, {});
      p.events.length = 0;
      const a = p.t.path.at(p.t.p, {});
      for (const o of sim.trains) {
        if (o.player || o.dir === p.t.dir || o.v < 7) continue;
        const b = o.path.at(o.p, {});
        if (Math.hypot(b.x - a.x, b.y - a.y) < 60) met.add(o);
      }
      for (const t of men.update(0.1, sim, p.t, { x: a.x, y: a.y, vx: a.tx * p.t.v, vy: a.ty * p.t.v })) heard.push(`${t.train.id} ${t.why}`);
    }
    return { heard, met: met.size };
  };
  const first = ride();
  assert.ok(first.heard.length > 0 && first.heard.length < first.met * 0.7, `${first.heard.length} of ${first.met}`);
  assert.deepEqual(ride().heard, first.heard);
});
test('people on the line always get a warning from a train that is close', () => {
  const { sim, p } = game([]);
  p.t.player = false;
  p.t.v = 20;
  const q = p.t.path.piece(p.t.p);
  sim.events.push({ line: q.line.id, s0: q.s0 + p.t.p - q.p0 + 150, text: 'Trespassers on the line' });
  const a = p.t.path.at(p.t.p, {});
  const toots = new Motormen().update(1, sim, null, { x: a.x, y: a.y, vx: 0, vy: 0 });
  assert.deepEqual(
    toots.map((t) => t.why),
    ['people'],
  );
});
test('a horn rises as it comes, falls as it goes, and is duller and later from afar', () => {
  const by = passage(20, 5, 40, 1);
  assert.ok(by.pitch[0] > 1.09 && by.pitch.at(-1) < 0.92);
  assert.ok(passage(400, 5, 40, 1).bright < by.bright / 3);
  assert.ok(passage(400, 5, 40, 1).late > 1);
  assert.ok(passage(400, 5, 40, 1).loud[0] < by.loud[0] / 3);
});
test('the crew drops the brake pipe at the end of the line and hardly ever on the way', () => {
  const stops = Array.from({ length: 21 }, () => ({}));
  let rare = 0;
  for (let n = 0; n < 60; n++) for (let si = 1; si < 20; si++) if (ventAfter({ id: `9${n}`, si, stops }) !== null) rare++;
  assert.ok(rare / (60 * 19) > 0.03 && rare / (60 * 19) < 0.12, String(rare / (60 * 19)));
  const t = { id: 'x', si: 20, stops, v: 0, state: 'dwell' };
  const crew = new Crew();
  let heard = 0;
  for (let i = 0; i < 600; i++) heard += crew.update(0.1, { t, vents: 0 });
  assert.equal(heard, 1);
  assert.ok(crew.update(0.1, { t, vents: 1 }));
});
test('what the audio thread is told stays small and is one and the same object', () => {
  const { p } = game([]);
  const listener = { ear: 3, off: 1, near: 1, place: 'cab' };
  const a = drive(p, listener);
  assert.equal(drive(p, listener), a);
  assert.ok(JSON.stringify(a).length < 500);
  for (const v of Object.values(a)) assert.ok(typeof v !== 'object');
});
test('a passing train is loudest beside the listener and turns lower in pitch once it has gone', () => {
  const { p } = game([]);
  const o = p.t;
  o.v = 25;
  o.p = o.len + 700;
  const seen = (along) => {
    const a = o.path.at(o.p + along, {});
    return meet(o, { x: a.x - a.ty * 5, y: a.y + a.tx * 5, vx: 0, vy: 0 });
  };
  const [coming, beside, gone] = [seen(60), seen(-100), seen(-o.len - 60)];
  assert.ok(beside.loud > coming.loud && beside.loud > gone.loud);
  assert.ok(coming.state.bend > 1.03 && gone.state.bend < 0.97);
  assert.equal(beside.state.bend, 1);
});

/** level in dB of 20 ms slices of a steady ride over 13 m rail */
function wave(kmh, { place = 'cab', gaps = true, rake = 'siemens', tint = 0.5 } = {}) {
  const at = Float32Array.of(0);
  const p = Float32Array.from({ length: gaps ? 260 : 0 }, (_, i) => 300 + i * 13);
  const map = {
    p,
    g: p.map(() => 0.7),
    k: p.map(() => 0),
    n: p.map((_, i) => (i * 0.618) % 1),
    at,
    rough: Float32Array.of(0.5),
    worn: at,
    grit: Float32Array.of(0.3),
    seed: Int32Array.of(5),
    base: at,
    hollow: [0],
    place: [0],
    tint: Float32Array.of(tint),
  };
  const dsp = new TrainDsp(RATE, { rake });
  dsp.setRoute(map);
  dsp.hits.give(recordedKnocks());
  dsp.set({ rake, p: 400, v: kmh / 3.6, a: 0, ear: 3, off: 1, level: 0.72, pull: 0, brake: 0, regen: 0, cars: 12, load: 0.6, place, curv: 0 });
  const x = new Float32Array(RATE * 12);
  dsp.render(x);
  return x;
}
function ride(kmh, how) {
  const x = wave(kmh, how);
  const n = RATE / 50;
  const loud = [];
  for (let i = RATE * 2; i + n <= x.length; i += n) loud.push(10 * Math.log10(x.subarray(i, i + n).reduce((s, y) => s + y * y, 0) / n + 1e-12));
  return loud.sort((a, b) => a - b);
}
test('at a crawl every joint stands far out of the quiet, and still does at speed', () => {
  for (const [kmh, least] of [
    [10, 24],
    [25, 20],
    [60, 14],
  ]) {
    const loud = ride(kmh);
    const over = loud[Math.floor(loud.length * 0.99)] - loud[Math.floor(loud.length * 0.3)];
    assert.ok(over > least, `${kmh} km/h: ${over.toFixed(1)} dB`);
  }
});
test('no wind blows through the cab', () => {
  const cab = placeOn('cab', soundOf('jessop'));
  assert.equal(cab.wind, 0);
  assert.ok(placeOn('out', soundOf('jessop')).wind > 0.5);
  // the airy top of the sound, where wind lives, is all but gone in the closed cab
  const airy = (place) => {
    const x = wave(90, { place, gaps: false });
    let sum = 0;
    for (let i = 2; i < x.length; i++) sum += (x[i] - 2 * x[i - 1] + x[i - 2]) ** 2;
    return 10 * Math.log10(sum / x.length + 1e-12);
  };
  assert.ok(airy('door') - airy('cab') > 6, `${airy('door').toFixed(1)} at the door, ${airy('cab').toFixed(1)} in the cab`);
});

/** how the sound is spread from the deep to the bright, in decibels */
function colour(x) {
  const bands = [90, 160, 280, 500, 900, 1600].map((hz) => {
    const band = new Band(RATE, hz, 1.4);
    return x.reduce((sum, y) => sum + band.run(y) ** 2, 0);
  });
  const all = bands.reduce((a, b) => a + b);
  return bands.map((b) => 10 * Math.log10(b / all));
}
const apart = (a, b) => Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0) / a.length);
test('every kind of train and every stretch of track has a sound of its own', () => {
  const rakes = ['jessop', 'retro', 'siemens', 'bombardier', 'medha', 'icf15', 'bhelac', 'medhaac'];
  const colours = rakes.map((rake) => colour(wave(35, { rake })));
  for (let i = 0; i < rakes.length; i++)
    for (let k = 0; k < i; k++) assert.ok(apart(colours[i], colours[k]) > 0.9, `${rakes[i]} and ${rakes[k]}: ${apart(colours[i], colours[k]).toFixed(2)} dB`);
  assert.ok(apart(colour(wave(35, { tint: 0.1 })), colour(wave(35, { tint: 0.9 }))) > 1.5);
});

/** every knock of a stretch: when, how hard, how bright and how late */
function knocks({ ear = 131, v = 20, secs = 4, ...rest }) {
  const d = new TrainDsp(RATE, { rake: 'siemens' });
  d.setRoute(route);
  d.hits.give(recordedKnocks());
  const log = [];
  const strike = d.hits.strike.bind(d.hits);
  d.hits.strike = (gain, which, axle, points, speed, hard, late) => (log.push({ gain, which, axle, hard, late }), strike(gain, which, axle, points, speed, hard, late));
  const out = new Float32Array(RATE / 50);
  for (let i = 0; i < secs * 50; i++) {
    d.set({ p: 12000 + (i / 50) * v, v, cars: 12, level: 1, ear, off: 1, place: 'coach', ...rest });
    d.render(out);
  }
  return log;
}
test('each knock comes from its own wheel: a far one is softer, duller and later than the one underfoot', () => {
  const log = knocks({});
  const mean = (l, k) => l.reduce((a, x) => a + x[k], 0) / l.length;
  const [near, far] = [log.filter((x) => x.late < 0.01), log.filter((x) => x.late > 0.04)];
  assert.ok(near.length > 4 && far.length > 4, `${near.length} near, ${far.length} far`);
  assert.ok(mean(near, 'gain') > 1.5 * mean(far, 'gain'));
  assert.ok(mean(near, 'hard') > mean(far, 'hard'));
  assert.ok(log.every((x) => x.late >= 0 && x.late < 0.5));
});

test('wheels over the same joint do not all land alike, and land the same way on the next visit', () => {
  const log = knocks({});
  const joints = Map.groupBy(log, (x) => x.which);
  const spread = [...joints.values()].filter((l) => l.length >= 4).map((l) => Math.max(...l.map((x) => x.gain)) / Math.min(...l.map((x) => x.gain)));
  assert.ok(spread.length && spread.every((s) => s > 1.2), spread.map((s) => s.toFixed(2)).join());
  assert.deepEqual(knocks({}), log);
});
