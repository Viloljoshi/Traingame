// Empty rakes between the sidings and the first or last platform of their day.
// The user knows that the 06:15 slow and the 08:10 fast come empty from Vangani and leave Badlapur from platform 3. Those and the others at Badlapur and Ambernath
// are named here, because their platforms had to be chosen by hand; empties/find.mjs works out the rest. No list of them is published.

import { Finder } from './empties/find.mjs';

/** station -> departures whose rake comes from the sidings: train, siding track, and '=' where it leaves from the running line */
const OUT = {
  BUD: [
    { n: '96202', road: 'BUDY1' },
    { n: '96204', road: 'VGIY1', from: '=' },
    { n: '96206', road: 'BUDY2', from: '=' },
    { n: '95204', road: 'VGIY1', from: '=' },
    { n: '96210', road: 'VGIY1', from: '=' },
  ],
  ABH: ['96302', '96304', '96306', '96308', '96310', '95306', '95310'].map((n, i) => ({ n, road: `ABHY${(i % 2) + 1}` })),
};
/** where the last rakes of the evening go, in turn */
const IN = { BUD: ['VGIY1', 'BUDY1', 'VGIY1', 'BUDY2'] };
const EVENING = 21 * 60; // earlier arrivals stand at the platform for a later train
const RUN = { VGIY: 12, BUDY: 4, ABHY: 4 }; // minutes between siding and platform
const HOLD = 6; // minutes the empty rake stands at the platform before it leaves with passengers
const EMPTYING = 5; // minutes after the arrival of the last train
const READY = 20; // minutes a rake stands on the siding with its crew on board
const BETWEEN = 6; // least minutes between two trains on one siding

const placeOf = (road) => road.slice(0, -1);
const listed = Object.entries(OUT).flatMap(([code, list]) => list.map((o) => [o.n, { ...o, code }]));
const outs = new Map(listed);
/** does this train start with a rake from the sidings? @returns {string|undefined} the platform it then leaves from, if not one of the usual */
export const startsEmpty = (t) => outs.has(t.n) && outs.get(t.n).code === t.s[0][0];
export const platformAfter = (t) => (startsEmpty(t) ? outs.get(t.n).from : undefined);

const empty = (t, more) => ({
  n: `E${t.n}`,
  d: t.d,
  sys: t.sys,
  k: 'E',
  c: t.c,
  r: t.r,
  f: 0,
  ...more,
});
function outOf(t) {
  const { road, code } = outs.get(t.n);
  const place = placeOf(road);
  const leave = t.s[0][1] - HOLD - RUN[place];
  const first = t.l[0][0];
  const legs = [[`C_U_${road}`, place], ['C_UF', place, 1]]; // prettier-ignore
  if (first !== 'C_UF') legs.push([first, code]);
  return empty(t, { f: t.f, dir: -1, to: code, as: [t.to, t.s[0][1]], s: [[place, leave - READY, leave], [code, leave + RUN[place]]], l: legs, nx: t.n }); // prettier-ignore
}
function backInto(t, road) {
  const place = placeOf(road);
  const leave = t.s.at(-1)[1] + EMPTYING;
  const last = t.l.filter((l) => l[0]).at(-1)[0];
  const legs = last === 'C_DF' ? [['C_DF', t.to]] : [[last, t.to], ['C_DF', t.to, 1]]; // prettier-ignore
  return empty(t, { dir: 1, to: place, s: [[t.to, leave], [place, leave + RUN[place]]], l: [...legs, [`C_D_${road}`, place]] }); // prettier-ignore
}
/** the runs nobody named, worked out from the timetable and the rails; the last trains are told of theirs */
function found(trips, named, { net, sidings }) {
  const roads = net.sidings;
  const roadOf = (t) => {
    const [id] = t.l.find(([line]) => net.lines[line].yard);
    return roads.find((r) => id.endsWith(`_${r.code}${r.no}`));
  };
  const known = named.map((t) => ({
    road: roadOf(t),
    nx: t.nx,
    d: t.d,
    from: t.s.find(([c]) => c in RUN)[1],
    to: t.s.find(([c]) => c in RUN).at(-1),
  }));
  const finder = new Finder(net, roads, sidings, trips, known);
  const out = finder.starts().map((t) => finder.bring(t)).filter(Boolean); // prettier-ignore
  const back = finder.ends().map((t) => finder.take(t)).filter(Boolean); // prettier-ignore
  const runs = [
    ...out.map(({ t, code, place, legs, dir, times: [from, leave, arrive] }) => empty(t, { f: t.f, dir, to: code, as: [t.to, t.s[0][1]], s: [[place, from, leave], [code, arrive]], l: legs, nx: t.n })),
    ...back.map(({ t, code, place, legs, dir, times: [leave, arrive] }) => empty(t, { dir, to: place, s: [[code, leave], [place, arrive]], l: legs })),
  ]; // prettier-ignore
  for (const { t } of back) t.nx = `E${t.n}`;
  return runs;
}
/**
 * The runs of empty rakes that belong to a timetable.
 * @param {object[]} trips the finished timetable; last trains that go to the sidings are given their empty run as next train (`nx`)
 * @param {{net: object, sidings: object[]}} rails the network with its sidings, and those of yards.json
 * @returns {object[]} the empty runs, k: 'E'; `as` is the terminus and the minute of the train they form, `f` whether that one is fast
 */
export function emptyRuns(trips, rails) {
  const locals = trips.filter((t) => t.k === 'L' && t.sys === 'CR');
  const out = locals.filter(startsEmpty).map(outOf);
  const back = Object.entries(IN).flatMap(([code, roads]) => {
    let turn = 0;
    const last = locals.filter((t) => t.to === code && !t.nx && !t.y && t.s.at(-1)[1] >= EVENING).sort((a, b) => a.s.at(-1)[1] - b.s.at(-1)[1]);
    return last.map((t) => {
      const twin = last.find((q) => q.n === t.n);
      const run = backInto(t, roads[(twin === t ? turn++ : turn - 1) % roads.length]); // the same train with another rake on some days
      t.nx = run.n;
      return run;
    });
  });
  const crowded = clashes([...out, ...back]);
  if (crowded.length) throw new Error(`two empty rakes on one siding: ${crowded.join(', ')}`);
  const named = [...out, ...back];
  const all = [...named, ...found(trips, named, rails)];
  const twice = all.filter((a, i) => all.some((b, j) => j > i && a.n === b.n && a.d & b.d));
  if (twice.length) throw new Error(`two empty runs of one number: ${twice.map((t) => t.n).join(', ')}`);
  return all;
}
/** pairs that would stand on the same siding at the same time */
function clashes(runs) {
  const stays = runs.map((t) => {
    const at = t.s.findIndex(([c]) => c in RUN);
    const [, from, to = from] = t.s[at];
    return {
      n: t.n,
      d: t.d,
      road: t.l.find(([id]) => id.includes(t.s[at][0]))[0].slice(4),
      from,
      to,
    };
  });
  return stays.flatMap((a, i) => stays.slice(i + 1).filter((b) => a.d & b.d && a.road === b.road && a.from < b.to + BETWEEN && b.from < a.to + BETWEEN).map((b) => `${a.n}/${b.n}`)); // prettier-ignore
}
