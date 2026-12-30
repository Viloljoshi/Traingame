// A running line whose platform also takes trains the other way: platform 5 at Kalyan lies on the up fast line, and fast trains from Mumbai come in there too.
// For them it is a platform track of its own on the same rails. Whoever stands there is noted on both, so that the signals of the line keep everybody else out.
import { Line, loopData, platEnds } from './network.js';
import { twinLine } from './yardRoads.js';

const STEP = 20; // metres between points
const LEAD = { back: 200, front: 440 }; // metres of the line before and after the platform on which trains may cross over
const ASIDE = 0.9; // metres the starter of the running line stands further on, clear of the crossover that passes the end of the platform; its points begin 5 m later
const PAST = 110; // metres beyond the platform after which a leaving train is off these rails

/**
 * Adds the track to the lines trains can be sent over. It is left out when all lines are looked through, because its rails are there already.
 * @param {import('./network.js').Network} net @param {{code: string, no: string, on: string}} what
 */
export function lendTrack(net, { code, no, on }) {
  const over = net.lines[on];
  const [front, back] = platEnds(code, over);
  const before = Math.ceil((back + LEAD.back) / STEP) * STEP;
  const n = Math.ceil((before + front + LEAD.front) / STEP) + 1;
  const pts = Array.from({ length: n }, (_, i) => over.at(over.st[code] + before - i * STEP, {})).flatMap((p) => [p.x, p.y, p.z].map((v) => v * 100));
  const loop = { code, no, sys: over.sys, bay: 0, s: before, ends: [back, front], lead: [LEAD.back, LEAD.front], n, pts };
  const line = Object.assign(new Line(twinLine(loop, 1), loopData(loop, 1)), { over });
  line.twin = line;
  const starter = over.sig.find((g) => g.kind === 'S' && g.s > over.st[code] && g.s < over.st[code] + LEAD.front);
  if (starter) starter.s += ASIDE;
  net.lent.push(line);
  Object.defineProperty(net.lines, line.id, { value: line, enumerable: false });
}
/** stretches of track that trains are on, with the rails of the running line below a lent one @param {{line: Line, a: number, b: number}[]} spans @returns {object[]} */
export const withRails = (spans) => spans.flatMap((s) => (s.line.over ? [s, { ...s, ...lentRails(s.line, s.a, s.b) }] : [s]));
/** the stretch of the running line that a train on a lent track is on @param {Line} line @param {number} a @param {number} b metres along the track */
export function lentRails(line, a, b) {
  const { over } = line;
  const [code, s] = line.stations[0];
  const upTo = s + platEnds(code, line)[1] + PAST;
  const across = (x) => over.st[code] + s - Math.min(x, upTo);
  return { line: over, a: across(b), b: across(a) };
}
