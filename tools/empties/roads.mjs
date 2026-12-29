// The sidings that empty rakes start from and go back to. The user knows of those from Vangani; car sheds and sidings elsewhere are on the map and in the railways' own lists,
// but which train comes out of which is not published.

/**
 * By place: railway, name in English and Marathi, and its tracks as [number, id in yards.json, way trains leave for service: 1 away from Mumbai, -1 towards it, end with a buffer: 1 the far one, -1 the Mumbai one, 0 none].
 * No two of a railway may share rails: their trains know nothing of each other there.
 */
export const ROADS = {
  VGIY: { sys: 'CR', name: 'Vangani sidings', mr: 'वांगणी साइडिंग', tracks: [['1', '1501441982', -1, 1]] },
  BUDY: { sys: 'CR', name: 'Badlapur sidings', mr: 'बदलापूर साइडिंग', tracks: [['1', 'BUD-R1', -1, 0], ['2', 'BUD-L1', -1, 0]] },
  ABHY: { sys: 'CR', name: 'Ambarnath sidings', mr: 'अंबरनाथ साइडिंग', tracks: [['1', 'ABH-R1', -1, 0], ['2', 'ABH-L1', -1, 0]] },
}; // prettier-ignore
