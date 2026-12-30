// How the stations of each line look: roof, columns, walls and paint; and the theme of every hall below ground.

/**
 * @typedef {Object} Style
 * @property {'arch'|'fold'|'wing'|'wave'|'shed'|'tree'} roof
 * @property {'post'|'vee'|'lean'|'round'|'tree'} column
 * @property {'portal'|'pier'} legs how the station stands on the road
 * @property {'fins'|'bands'|'mesh'|'scales'} side cladding outside the platforms
 * @property {string} steel, @property {string} skin roof from above, @property {string} soffit roof from below, @property {string} trim
 */
const base = { roof: 'arch', column: 'post', legs: 'pier', side: 'fins', steel: '#e4e6e4', skin: '#c9ced0', soffit: '#eceeec', trim: '#7d868b' };
const style = (o) => Object.freeze({ ...base, ...o });
/** by the label of the line a stop belongs to */
export const STYLES = {
  1: style({ roof: 'arch', column: 'post', legs: 'portal', side: 'bands', skin: '#b8c6d2', steel: '#e8ecee' }),
  '2A': style({ roof: 'fold', column: 'vee', side: 'fins', skin: '#d5d3ca', steel: '#50565b', soffit: '#f1efe8' }),
  '2B': style({ roof: 'wave', column: 'round', side: 'scales', skin: '#d2d1c8', steel: '#dfe0dc', soffit: '#efeee8' }),
  3: style({ roof: 'shed', column: 'post', side: 'fins', skin: '#bfd0d2' }),
  4: style({ roof: 'wave', column: 'vee', side: 'scales', skin: '#c8d2ca', steel: '#e4e8e4' }),
  '4A': style({ roof: 'shed', column: 'tree', side: 'fins', skin: '#ccd3c8' }),
  5: style({ roof: 'fold', column: 'post', side: 'mesh', skin: '#d6cfc6', steel: '#6a5f58' }),
  6: style({ roof: 'shed', column: 'vee', side: 'bands', skin: '#d3cfd2', steel: '#e9e4e7' }),
  7: style({ roof: 'wing', column: 'lean', side: 'fins', skin: '#ccd0d2', steel: '#eceded' }),
  '7A': style({ roof: 'arch', column: 'vee', side: 'mesh', skin: '#cfd0d0', steel: '#dcdcda' }),
  8: style({ roof: 'tree', column: 'tree', side: 'mesh', skin: '#d8d2c2', steel: '#d9c79a', soffit: '#f0ead9' }),
  9: style({ roof: 'arch', column: 'lean', side: 'mesh', skin: '#d5cfcb', steel: '#ece7e4' }),
  10: style({ roof: 'wave', column: 'lean', side: 'bands', skin: '#cbd4c6' }),
  11: style({ roof: 'shed', column: 'round', side: 'fins', skin: '#c6d0ca' }),
  12: style({ roof: 'wing', column: 'vee', side: 'scales', skin: '#d8d1c6', steel: '#5f6468' }),
  13: style({ roof: 'tree', column: 'tree', side: 'bands', skin: '#cdc9d6', steel: '#e6e2ee' }),
  14: style({ roof: 'fold', column: 'lean', side: 'mesh', skin: '#d6ccd3', steel: '#ebe5e9' }),
};
/** @param {string} label, @returns {Style} */
export const styleOf = (label) => STYLES[label] || STYLES[1];

/** stations that people know, with what makes them special */
export const LANDMARKS = {
  '1-GHK': { grand: true, gable: true, tower: true },
  '1-AND': { grand: true, gable: true, tower: true },
  '1-VER': { gable: true },
  '2-DHE': { grand: true, tower: true },
  '7-DH9': { grand: true, tower: true },
  '7-GDV': { grand: true, tower: true },
  '2-ADW': { grand: true },
  '2-BKM': { grand: true, tower: true },
  '2-IFL': { grand: true, tower: true },
  '6-SV6': { grand: true },
  '5-KYM': { grand: true },
  '8-NMI': { grand: true, tower: true },
  '14-BDL': { grand: true },
};
/**
 * Halls below ground: [ceiling, motif of the walls, ground, second, third colour].
 * Ceilings: lines, coffer, vault, flare (columns that open like trees), wave, arches.
 */
const HALLS = {
  '3-CFP': ['wave', 'waves', '#0f6f8c', '#7fd0d8', '#f0e6cf'],
  '3-VBH': ['coffer', 'dome', '#7a2f2a', '#e0c28a', '#f3ead6'],
  '3-CGM': ['lines', 'deco', '#d8a24a', '#1f4e5f', '#f5ecd8'],
  '3-HTC': ['arches', 'arches', '#8a6b4a', '#d9c7a4', '#5c2f22'],
  '3-CST': ['arches', 'gothic', '#6e4a35', '#e2c998', '#2f5d62'],
  '3-KBD': ['lines', 'textile', '#a8324a', '#f0b429', '#f6e8d4'],
  '3-GGN': ['lines', 'music', '#e07a2c', '#3c2348', '#f7e3bf'],
  '3-GRD': ['coffer', 'music', '#4a2b57', '#e8b64a', '#d9d0e2'],
  '3-JSS': ['lines', 'rails', '#22506e', '#e07b39', '#dfe6e8'],
  '3-MHX': ['vault', 'horses', '#3f7d4e', '#e9dfc3', '#7a3b22'],
  '3-SCM': ['coffer', 'orbits', '#1c2f5c', '#5fd0e0', '#f2b84b'],
  '3-AAC': ['lines', 'mills', '#8c3f2b', '#d8b48a', '#40484c'],
  '3-WRL': ['wave', 'boats', '#17647c', '#f0c24d', '#e9f1ee'],
  '3-SDV': ['vault', 'lotus', '#c1462e', '#f4b93f', '#fbeccb'],
  '3-DDM': ['lines', 'lotus', '#d7932a', '#a62c4e', '#fdf0d2'],
  '3-SHM': ['lines', 'leaves', '#2f7a5c', '#cfe0a8', '#f4efdc'],
  '3-DRV': ['coffer', 'pots', '#b2603a', '#efc79a', '#4f2b1c'],
  '3-BKC': ['coffer', 'facets', '#13586b', '#6fd3da', '#e9c46a'],
  '3-BNC': ['lines', 'deco', '#8b4a6b', '#f2c9b8', '#f7ede4'],
  '3-STC': ['lines', 'leaves', '#3c7f8a', '#f0d28a', '#f6f1e2'],
  '3-CT1': ['wave', 'planes', '#2a5b8f', '#dfeaf2', '#f0a63a'],
  '3-SHR': ['lines', 'planes', '#486b7c', '#f3f0e6', '#e36f3d'],
  '3-CT2': ['flare', 'peacock', '#0f6a6e', '#d9b45a', '#f5f2e6'],
  '3-MR3': ['lines', 'facets', '#7b3f8c', '#e9c9ee', '#f3b23f'],
  '3-MDC': ['coffer', 'circuit', '#26404f', '#58c6c0', '#e9edee'],
  '3-SPZ': ['lines', 'circuit', '#1d4b78', '#8fd0f2', '#f2c14e'],
  '7-CS7': ['flare', 'planes', '#8f2430', '#e9c88a', '#f4efe6'],
  '8-C81': ['flare', 'peacock', '#7c5a1c', '#e8cf8c', '#f7f1df'],
  '11-CS1': ['arches', 'gothic', '#0f5f48', '#e2c998', '#f3ecd9'],
  '11-CRW': ['arches', 'arches', '#6b4a2e', '#d9c08c', '#1d6b50'],
  '11-HRN': ['arches', 'arches', '#4a5a52', '#d8d0b4', '#8a4b2e'],
  '11-GOI': ['arches', 'gateway', '#8c6a35', '#e9d5a0', '#1d5c63'],
  '11-SWR': ['wave', 'birds', '#1f6d70', '#f08fa0', '#eef2ea'],
};
const CEILINGS = ['lines', 'coffer', 'vault', 'lines', 'wave'];
const MOTIFS = ['facets', 'textile', 'deco', 'leaves', 'waves', 'circuit'];
/** @returns {{ceiling: string, motif: string, colours: string[]}} */
export function hallOf(stop, line) {
  const own = HALLS[stop.id];
  if (own) return { ceiling: own[0], motif: own[1], colours: own.slice(2) };
  return { ceiling: CEILINGS[stop.i % 5], motif: MOTIFS[(stop.i * 5 + 2) % 6], colours: [line.colour, '#e9dcb8', '#f4efe4'] };
}
