// The lines of the departures board, which of them a train belongs to, and good trains to start with.

/**
 * @typedef {object} Route
 * @property {'CR'|'WR'|'HB'} sys the railway its trains run on
 * @property {string} name in full
 * @property {string} short as on the tab
 * @property {string} home the end trains run away from
 */
/** @type {Record<string, Route>} */
export const ROUTES = {
  SE: { sys: 'CR', name: 'Central: CSMT to Karjat and Khopoli', short: 'CSMT – Khopoli', home: 'CSMT' },
  NE: { sys: 'CR', name: 'Central: CSMT to Kasara', short: 'CSMT – Kasara', home: 'CSMT' },
  WR: { sys: 'WR', name: 'Western: Churchgate to Virar', short: 'Churchgate – Virar', home: 'Churchgate' },
  HP: { sys: 'HB', name: 'Harbour: CSMT to Vashi, Belapur and Panvel', short: 'CSMT – Panvel', home: 'CSMT' },
  HG: { sys: 'HB', name: 'Harbour: CSMT to Bandra and Goregaon', short: 'CSMT – Goregaon', home: 'CSMT' },
  TH: { sys: 'HB', name: 'Trans-Harbour: Thane to Vashi, Nerul and Panvel', short: 'Thane – Panvel', home: 'Thane' },
};
const KASARA = new Set(['SHAD', 'ABY', 'TLA', 'KSRA', 'ASO', 'KDV', 'VSD', 'ATG', 'THS', 'KE', 'OMB']);
const uses = (t, re) => t.l.some(([line]) => re.test(line));

/** @param {object} t a local of the timetable @returns {string} the route it is listed under */
export function routeOf(t) {
  if (t.sys === 'WR') return 'WR';
  if (t.sys === 'HB') {
    if (uses(t, /^H_[DU][TV]/)) return 'TH';
    return uses(t, /^H_[DU]A/) ? 'HG' : 'HP'; // a train from Panvel to Goregaon starts out on the main line and is found on each for its own half
  }
  return uses(t, /C_(DS|US)/) && t.s.some(([c]) => KASARA.has(c)) ? 'NE' : 'SE';
}

const from = (t, code) => t.s[0][0] === code;
/** title, what it is like, which trains, and the minute of the day to look around */
export const PICKS = [
  ['The Khopoli run', 'End to end, 115 km, down the Bhor Ghat foothills', (t) => t.sys === 'CR' && from(t, 'CSMT') && t.to === 'KHPI', 960],
  ['Across the creek to Panvel', 'Harbour line end to end, over the long Vashi bridge', (t) => t.sys === 'HB' && from(t, 'CSMT') && t.to === 'PNVL', 1050],
  ['Harbour to Goregaon', 'The flyover at Wadala, then alongside the Western line', (t) => t.sys === 'HB' && from(t, 'CSMT') && t.to === 'GMN', 540],
  ['Thane to Panvel', 'Trans-Harbour, below the Parsik hills through Navi Mumbai', (t) => t.sys === 'HB' && from(t, 'TNA') && t.to === 'PNVL', 1080],
  ['Morning crush to CSMT', 'Fast up from Karjat side into the peak', (t) => t.sys === 'CR' && t.to === 'CSMT' && t.f && from(t, 'KJT'), 460],
  ['Evening on yellows', 'Slow down local, trains stacked signal to signal', (t) => t.sys === 'CR' && from(t, 'CSMT') && !t.f && t.to === 'KYN', 1110],
  ['Virar fast', 'The most crowded train in the city', (t) => t.sys === 'WR' && from(t, 'CCG') && t.to === 'VR' && t.f, 1125],
  ['Churchgate, all stations', 'Up slow from Borivali, morning', (t) => t.sys === 'WR' && t.to === 'CCG' && !t.f && from(t, 'BVI'), 510],
];
