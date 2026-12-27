// What stands at the stations only the Harbour and Trans-Harbour trains call at, measured on satellite pictures and the map in December 2026.
// Metres: u along the first track away from the terminus, v to its right, both from the middle of the station. The notes come out in the form of data-src/station_looks.json.
import { platformShape } from '../../src/world/platformShape.js';

const PALE = '#a5a19a';
const BLUE = '#7f9cc4';
const BEIGE = '#cfc4ae';

/** roof over a platform: [number, from, to, kind, colour, plain?] */
const T = (pf, a, b, kind = 'butterfly', colour = PALE, plain = false) => ({ pf, a, b, kind, colour, plain });
/** a roof over all the tracks: [kind, u from, u to, v from, v to, colour, more] */
const H = (kind, a, b, c, d, colour, more = {}) => ({ kind, u: [a, b], v: [c, d], colour, ribs: false, over: 'tracks too', pf: [], ...more });
/** the same laid square to the tracks */
const X = (kind, u, width, c, d, colour) => ({ ...H(kind, u - width / 2, u + width / 2, c, d, colour), line: [[u, c], [u, d]], width }); // prettier-ignore
const fob = (line, width, colour = PALE, more = {}) => ({ kind: 'fob', name: 'foot bridge', line, width, roofed: true, colour, ...more });
const walk = (line, width, colour = '#b9b5ac', more = {}) => ({ kind: 'skywalk', name: 'skywalk', line, width, roofed: true, colour, ...more });
const B = (kind, name, a, b, c, d, storeys, more = {}) => ({ kind, name, u: [a, b], v: [c, d], storeys, ...more });
/** heads of the stairs down to a passage below the tracks, one on every platform; `ways` is towards which end each goes down */
const subways = (...at) => ({ subways: at });

const NOTES = {
  DKRD: {
    roofs: [T('1', 72, 125), T('2', -140, -104, 'gable', BLUE), T('2', -102, 88)],
    bridges: [fob([[-111, -6], [-121, 24]], 5, '#8d6650'), walk([[118, 14], [117, 48]], 5), walk([[118, 16], [154, 17]], 5)],
    buildings: [B('booking', 'Dockyard Road booking hall under a wide sheet roof', 88, 122, 10, 24, 1, { roof: '#c8c6be', wall: '#d8ccb0' })],
  },
  RRD: {
    roofs: [T('1', -126, -14, 'gable', BLUE), T('1', -10, 34), T('1', 46, 126), T('2', -128, 32), T('2', 46, 128)],
    bridges: [fob([[40, -45], [40, 18]], 7, '#c4c6c6'), fob([[-158, -9], [-158, 18]], 9, '#9c5248', { name: 'red tiled bridge of the station house' })],
    buildings: [B('heritage', 'Reay Road station house, stone and red tiles, 1910', -168, -160, -26, -10, 2, { roof: '#9c5248', wall: '#a8906c' })],
  },
  CTGN: {
    roofs: [T('1', -112, -78, 'gable', BLUE), T('1', -72, 96), T('1', 106, 126), T('2', -118, 94), T('2', 106, 126)],
    bridges: [walk([[-150, 5], [-149, -22], [-110, -35], [-50, -43], [0, -35], [60, -20], [104, -9], [172, 9]], 5), fob([[106, -17], [101, 30]], 6), walk([[180, -18], [172, 9]], 6)],
    buildings: [],
  },
  SVE: {
    roofs: [T('1', -58, 100), T('2', -58, 100)],
    bridges: [fob([[-62, -20], [-61, 13]], 4, '#7f93ad'), fob([[110, -18], [113, 14]], 8), fob([[170, -28], [176, 22]], 4)],
    buildings: [B('cabin', 'Sewri station office', 138, 182, -22, -14, 1, { roof: '#cfc6b2' })],
  },
  VDLR: {
    roofs: [T('1', -62, 28, 'cantilever'), T('1', 44, 130, 'cantilever', '#8f8c86'), T('1', 144, 196, 'butterfly', '#a9b4bd'), T('2', -129, -80), T('2', -64, 30), T('2', 44, 128), T('4', -140, -80, 'cantilever', '#8d8a84'), T('4', -64, 28, 'cantilever', '#8d8a84'), T('4', 44, 134, 'cantilever', '#8d8a84')],
    bridges: [fob([[-73, -13], [-72, 25]], 6, '#c2c4c3'), fob([[37, -15], [37, 27]], 8, '#c2c4c3', { lift: true, escalator: true }), fob([[138, -20], [138, 24]], 7, '#b6b8b6'), walk([[158, -22], [158, 4], [164, 5], [165, 62]], 5)],
    buildings: [B('booking', 'Wadala Road booking office', 96, 118, -28, -15, 1)],
  },
  GTBN: {
    roofs: [T('1', -120, -72, 'gable'), T('1', -40, 66, 'gable'), T('1', 90, 132, 'butterfly', '#8f7a6c')],
    bridges: [fob([[-131, -36], [-130, 27]], 6), fob([[79, -10], [79, 30]], 8, '#c6c8c8', { escalator: true })],
    buildings: [],
  },
  CHF: {
    roofs: [T('1', -172, -52), T('1', -34, 20), T('1', 28, 96, 'butterfly', '#93a4bd'), T('1', 98, 130, 'gable', '#4f6fb0'), T('2', -86, -52), T('2', -34, -18), T('2', 22, 126, 'gable', '#4f72b8')],
    bridges: [fob([[-43, -8], [-42, 28]], 8, '#cfd0ce'), fob([[142, 2], [138, 39]], 10, '#9c4f3c', { name: 'red foot bridge' })],
    buildings: [],
  },
  TKNG: {
    roofs: [T('1', -96, 94), T('1', 110, 134), T('2', -132, -114), T('2', -96, 94), T('2', 110, 132)],
    bridges: [fob([[-105, -15], [-105, 17]], 8, '#bfc1c0'), fob([[103, -20], [103, 15]], 6, '#bfc1c0')],
    buildings: [B('booking', 'Tilak Nagar booking office', -220, -200, -26, -8, 1, { roof: '#d0d2d0' })],
  },
  CMBR: {
    roofs: [T('1', -96, -34, 'gable'), T('1', -8, 134, 'gable')],
    bridges: [walk([[-230, -8], [-104, -10], [-24, -8]], 5, '#8f8f8b'), fob([[-104, -13], [-103, 25]], 7), fob([[-24, -10], [-17, 20]], 10, '#a8876f', { escalator: true }), fob([[158, -11], [158, 20]], 6)],
    buildings: [],
  },
  GV: {
    roofs: [T('1', -138, -80), T('1', -66, 36, 'butterfly', '#c9b18a'), T('1', 52, 108, 'butterfly', '#c9b18a'), T('2', -136, -80), T('2', -66, 36), T('2', 52, 108, 'butterfly', '#8b8983')],
    bridges: [fob([[-73, -13], [-73, 18]], 6), fob([[43, -17], [44, 19]], 8), fob([[117, -15], [118, 21]], 9, PALE, { escalator: true })],
    buildings: [B('booking', 'Govandi booking office', 76, 86, 22, 36, 1)],
  },
  MNKD: {
    roofs: [T('1', -66, 30), T('1', 42, 72), T('1', 86, 124), T('2', -66, 32), T('2', 42, 74), T('2', 86, 126)],
    bridges: [fob([[-72, -18], [-79, 22], [-91, 62]], 7, '#a9adae'), fob([[36, -19], [38, 10]], 8), fob([[78, -23], [81, 11]], 8, PALE, { escalator: true })],
    buildings: [B('booking', 'Mankhurd booking office, striped sheet roof', -26, 6, 16, 28, 1, { roof: '#b9c8d8' })],
  },
  VSH: {
    halls: [H('barrels', -150, -120, -14, 48, '#8fa3c2'), H('offices', -118, 126, -27, 47, '#b9b4a8')],
    bridges: [fob([[224, -18], [215, 62]], 5)],
    buildings: [
      ...[-134, -90, -54, -14, 56, 92, 132].map((u, i) => B('office', `Vashi Infotech Park, tower ${i + 1}`, u - 14, u + 14, -58, -30, i % 2 ? 7 : 8, { wall: '#e2dfd5', roof: '#d8d8d2' })),
      ...[-82, -44, -10, 22, 54, 86, 118].map((u, i) => B('office', `Vashi Infotech Park, tower ${i + 8}`, u - 13, u + 13, 49, 74, i % 2 ? 8 : 7, { wall: '#e2dfd5', roof: '#d8d8d2' })),
    ],
    ...subways(-54, 50),
  },
  SNCR: {
    halls: [H('coffers', -108, 106, -42, 24, '#8b8478'), H('slab', -133, -109, -40, 24, BLUE, { ribs: true }), H('slab', 107, 132, -42, 26, BLUE, { ribs: true })],
    bridges: [],
    buildings: [B('entrance', 'Sanpada station, west front in concrete and glass', -96, 104, -62, -44, 3, { wall: BEIGE }), B('entrance', 'Sanpada station, east front', -92, 98, 28, 42, 3, { wall: '#e6e2d8' })],
    ...subways(-57, 50),
  },
  JNJ: {
    halls: [H('coffers', -104, 88, -33, 44, '#8b8478'), H('slab', -141, -105, -33, 28, BLUE, { ribs: true }), H('slab', 89, 128, -32, 30, BLUE, { ribs: true })],
    bridges: [],
    buildings: [B('entrance', 'Juinagar station, west front', -102, 92, -52, -40, 2, { wall: BEIGE }), B('entrance', 'Juinagar station, east front', -106, 92, 46, 62, 3, { wall: BEIGE })],
    ...subways(-59, 47),
  },
  NEU: {
    halls: [H('coffers', -100, -60, -30, 47, '#8b8478'), H('coffers', -42, 46, -30, 47, '#8b8478'), H('coffers', 64, 101, -30, 47, '#8b8478'), H('slab', -141, -101, -30, 54, BLUE, { ribs: true }), H('slab', 102, 142, -30, 54, BLUE, { ribs: true })],
    bridges: [fob([[-51, -46], [-51, 54]], 9, '#cdc6b6', { name: 'vaulted foot bridge, round roof' }), fob([[55, -46], [55, 54]], 9, '#cdc6b6', { name: 'vaulted foot bridge, round roof', escalator: true })],
    buildings: [B('entrance', 'Nerul station, west front in concrete and glass', -98, 102, -66, -48, 3, { wall: BEIGE }), B('entrance', 'Nerul station, east front', -98, 100, 55, 70, 3, { wall: BEIGE })],
  },
  SWDV: {
    halls: [H('podium', -152, 142, -25, 43, '#a59b8c')],
    bridges: [],
    buildings: [B('mall', 'Seawoods Grand Central, west wing', -140, 135, -60, -28, 4, { wall: '#c9bfae' }), B('mall', 'Seawoods Grand Central, east wing', -60, 60, 46, 74, 6, { wall: '#c9bfae' }), B('office', 'Seawoods Grand Central, tower 1', -156, -124, 48, 78, 12, { wall: '#dcd8cf' }), B('office', 'Seawoods Grand Central, tower 2', 66, 88, 48, 78, 12, { wall: '#dcd8cf' })],
    ...subways(-63, 62),
  },
  BEPR: {
    halls: [H('offices', -148, 146, -20, 43, '#b3aa9a')],
    bridges: [],
    buildings: [
      ...[-8, 42, 92, 140].map((u, i) => B('office', `Belapur station complex, block ${i + 1}`, u - 14, u + 14, -44, -24, i % 2 ? 6 : 7, { wall: '#e2dfd5' })),
      ...[-140, -100, -65, -22, 24, 78, 128].map((u, i) => B('office', `Belapur station complex, block ${i + 5}`, u - 14, u + 14, 46, 68, i % 2 ? 7 : 6, { wall: '#e2dfd5' })),
    ],
    ...subways(-53, 50),
  },
  KHAG: {
    halls: [H('podium', -134, 142, -14, 55, '#8a8072', { ribs: true })],
    bridges: [],
    buildings: [B('entrance', 'Kharghar station entrance under a slanting gable', 50, 78, -44, -18, 2, { roof: '#9a968c', wall: BEIGE }), B('booking', 'Kharghar booking office', -66, -46, -46, -20, 2, { wall: BEIGE })],
    ...subways(-57, 66),
  },
  MANR: {
    roofs: [T('1', -138, 137, 'gable', '#6f94cc'), T('2', -138, 137, 'gable', '#6f94cc')],
    halls: [],
    bridges: [],
    buildings: [B('booking', 'Mansarovar booking hall, west', -78, -58, -44, -24, 1, { wall: BEIGE }), B('booking', 'Mansarovar booking hall, west', 58, 78, -44, -24, 1, { wall: BEIGE })],
    ...subways(-68, 67),
  },
  KNDS: {
    roofs: [T('1', -134, 134, 'gable', '#5f8ec8'), T('2', -134, 134, 'gable', '#8fb4dc')],
    bridges: [],
    buildings: [B('booking', 'Khandeshwar station office, red tile roof', -15, 9, -34, -15, 1, { roof: '#b0563c', wall: BEIGE }), B('entrance', 'Khandeshwar entrance, round roof', -74, -56, -34, -15, 1, { wall: BEIGE, roof: '#cfc6ae' }), B('entrance', 'Khandeshwar entrance, round roof', 48, 68, -34, -15, 1, { wall: BEIGE, roof: '#cfc6ae' })],
    ...subways(-61, 59),
  },
  PNVL: {
    halls: [H('pyramids', -221, 82, -36, 43, '#a3a19e')],
    bridges: [fob([[89, -62], [89, 62]], 8, '#5a7fb4', { goesOn: true, escalator: true }), fob([[226, -62], [226, 44]], 8, '#5a7fb4')],
    buildings: [B('booking', 'Panvel booking hall', -20, 40, 50, 66, 2, { wall: BEIGE })],
    ...subways(-129),
  },
  KCE: {
    roofs: [T('1', -98, -12), T('1', -9, 24, 'gable', BLUE), T('1', 28, 128), T('2', -104, -90), T('2', -76, 130)],
    bridges: [fob([[-83, -12], [-84, 12]], 4, '#8f9cab'), fob([[140, -22], [145, 12]], 7, '#a9b0b8', { escalator: true })],
    buildings: [B('booking', "King's Circle booking office, tiled roof", -40, -14, -30, -20, 1, { roof: '#9a5f4c' })],
  },
  DIGH: {
    roofs: [T('1', -134, 134, 'butterfly', '#9ba1aa'), T('2', -134, 134, 'butterfly', '#9ba1aa')],
    bridges: [],
    buildings: [B('booking', 'Digha Gaon station building, west', -160, -108, -36, -22, 2, { wall: '#e2ddd0' }), B('booking', 'Digha Gaon station building, east', -150, -122, 32, 44, 2, { wall: '#e2ddd0' })],
    ...subways(-104, 100),
  },
  AIRL: {
    halls: [H('tiled', -136, 133, -10, 27, '#c2998a')],
    bridges: [],
    buildings: [B('entrance', 'Airoli station front, a crescent of concrete with a glass middle', -56, 62, -30, -15, 2, { wall: BEIGE })],
    ...subways(-69, 71),
  },
  RABE: {
    halls: [H('steps', -143, -75, -12, 25, '#cfc2a8'), H('steps', -61, 61, -12, 25, '#cfc2a8'), H('steps', 75, 133, -12, 25, '#cfc2a8'), X('gable', -68, 13, -17, 27, '#d8cdb6'), X('gable', 68, 13, -20, 27, '#d8cdb6')],
    bridges: [],
    buildings: [B('entrance', 'Rabale station front with a pointed porch', -76, 44, -26, -15, 1, { wall: BEIGE })],
    ...subways(-64, 66),
  },
  GNSL: {
    halls: [H('sails', -141, 133, -14, 25, '#cfc8ba')],
    bridges: [],
    buildings: [B('entrance', 'Ghansoli station, north entrance', -80, -58, -40, -17, 1, { wall: BEIGE, roof: '#8f857a' }), B('entrance', 'Ghansoli station, south entrance', 53, 74, -40, -17, 1, { wall: BEIGE, roof: '#8f857a' })],
    ...subways(-65, 65),
  },
  KPHN: {
    halls: [H('barrel', -144, 136, -8, 26, '#d3ccbd')],
    bridges: [],
    buildings: [B('entrance', 'Kopar Khairane entrance, barrel vault', -73, -53, -50, -12, 1, { wall: BEIGE, roof: '#d3ccbd' }), B('entrance', 'Kopar Khairane entrance, barrel vault', 49, 67, -50, -12, 1, { wall: BEIGE, roof: '#d3ccbd' })],
    ...subways(-68, 62),
  },
  TUH: {
    halls: [H('ribs', -153, 147, -19, 66, '#d6cab6')],
    bridges: [],
    buildings: [B('entrance', 'Turbhe station front', -26, 20, -34, -22, 1, { wall: BEIGE, roof: '#cfc6b2' }), B('booking', 'Turbhe booking office', -92, -66, -31, -22, 1, { wall: BEIGE })],
    ...subways(-71, 64),
  },
}; // prettier-ignore

/** the middle of a platform every 40 m, in the frame of the station */
function alongPlatform(shape, to, a, b) {
  const rows = shape.rows.map((r) => ({ p: to([r.x + (r.rx * r.w) / 2, r.y + (r.ry * r.w) / 2]), w: r.w })).filter((r) => r.p[0] >= a && r.p[0] <= b);
  if (rows.length < 3) return null;
  const line = rows.filter((_, i) => i % 8 === 0 || i === rows.length - 1).map((r) => r.p);
  const width = rows.reduce((s, r) => s + r.w, 0) / rows.length;
  return { line, width: width + 0.4 };
}
function roofOf(note, shapes, to) {
  const shape = shapes.find((s) => s.nums.includes(note.pf));
  const at = shape && alongPlatform(shape.shape, to, note.a, note.b);
  if (!at) return null;
  const v = at.line.map((p) => p[1]);
  return {
    pf: [note.pf],
    u: [note.a, note.b],
    v: [Math.min(...v) - at.width / 2, Math.max(...v) + at.width / 2],
    ...at,
    kind: note.kind,
    colour: note.colour,
    ribs: !note.plain,
  };
}
/** stair heads: on wide platforms in the middle, on narrow ones against the back */
const stairHeads = (note, shapes, to) =>
  (note.subways || []).flatMap((u, i) =>
    shapes.map(({ shape }) => {
      const [a, b] = i ? [u - 12, u - 2] : [u + 2, u + 12];
      const mid = alongPlatform(shape, to, a - 4, b + 4);
      const v = mid ? mid.line.reduce((s, p) => s + p[1], 0) / mid.line.length : null;
      return v === null ? null : B('subway', 'stair to the subway', a, b, v - 1.7, v + 1.7, 1);
    }),
  );

/**
 * @param {import('../../src/sim/network.js').Network} net
 * @param {(code: string) => {to: Function}} frameOf the frame of a station
 * @returns {Record<string, object>} notes by station code
 */
export function harbourNotes(net, frameOf) {
  const lines = Object.values(net.lines).filter((l) => l.id[0] === 'H' && !(l.loop && l.dir < 0));
  return Object.fromEntries(
    Object.entries(NOTES).map(([code, note]) => {
      const { to } = frameOf(code);
      const shapes = net.plats
        .filter((p) => p[0] === code && (p[1] || p[2])?.[0] === 'H')
        .map((def) => platformShape(net, lines, def))
        .filter(Boolean)
        .map((shape) => ({ shape, nums: shape.faces.map((f) => String(f.line.no ?? net.pf[code]?.[f.line.id] ?? '')) }));
      const roofs = (note.roofs || []).map((r) => roofOf(r, shapes, to)).filter(Boolean);
      return [code, { roofs: [...roofs, ...(note.halls || [])], bridges: note.bridges, buildings: [...note.buildings, ...stairHeads(note, shapes, to).filter(Boolean)] }];
    }),
  );
}
