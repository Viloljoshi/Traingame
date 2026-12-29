// The sidings that empty rakes start from and go back to. The user knows of those from Vangani; car sheds and sidings elsewhere are on the map and in the railways' own lists,
// but which train comes out of which is not published: see find.mjs.

/**
 * By place: railway, name in English and Marathi, and its tracks as [number, id in yards.json, way trains leave for service: 1 away from Mumbai, -1 towards it, end with a buffer: 1 the far one, -1 the Mumbai one, 0 none].
 * No two of a railway may share rails: their trains know nothing of each other there.
 */
export const ROADS = {
  VGIY: { sys: 'CR', name: 'Vangani sidings', mr: 'वांगणी साइडिंग', tracks: [['1', '1501441982', -1, 1]] },
  BUDY: { sys: 'CR', name: 'Badlapur sidings', mr: 'बदलापूर साइडिंग', tracks: [['1', 'BUD-R1', -1, 0], ['2', 'BUD-L1', -1, 0]] },
  ABHY: { sys: 'CR', name: 'Ambarnath sidings', mr: 'अंबरनाथ साइडिंग', tracks: [['1', 'ABH-R1', -1, 0], ['2', 'ABH-L1', -1, 0]] },
  KJTY: { sys: 'CR', name: 'Karjat yard', mr: 'कर्जत यार्ड', tracks: [['1', '1422139421', -1, 0]] },
  THKY: { sys: 'CR', name: 'Thakurli sidings', mr: 'ठाकुर्ली साइडिंग', tracks: [['1', '204348774', 1, 0], ['2', '397789322', 1, 0]] },
  KYNY: { sys: 'CR', name: 'Kalyan yard', mr: 'कल्याण यार्ड', tracks: [['1', '397789330', -1, 0]] },
  KLVY: { sys: 'CR', name: 'Kalva car shed', mr: 'कळवा कारशेड', tracks: [['1', '48793274', -1, 0]] },
  VVHY: { sys: 'CR', name: 'Vidyavihar sidings', mr: 'विद्याविहार साइडिंग', tracks: [['1', '107213225', 1, 0], ['2', '383026092', -1, 0]] },
  SNCY: { sys: 'HB', name: 'Sanpada car shed', mr: 'सानपाडा कारशेड', tracks: [['1', '1057929057', -1, 0], ['2', '490029218', 1, 0]] },
  BEPY: { sys: 'HB', name: 'Belapur sidings', mr: 'बेलापूर साइडिंग', tracks: [['1', '561161689', -1, 0], ['2', '561161690', -1, 0]] },
  PNVY: { sys: 'HB', name: 'Panvel yard', mr: 'पनवेल यार्ड', tracks: [['1', '562697013', 1, 0], ['2', '561159530', 1, 0], ['3', '561159526', 1, 0]] },
  GMHY: { sys: 'HB', name: 'Goregaon sidings', mr: 'गोरेगाव साइडिंग', tracks: [['1', '807592608', 1, 0]] },
  VDLY: { sys: 'HB', name: 'Wadala yard', mr: 'वडाळा यार्ड', tracks: [['1', '558731013', -1, 0]] },
  MMCY: { sys: 'WR', name: 'Mumbai Central car shed', mr: 'मुंबई सेंट्रल कारशेड', tracks: [['1', '48919007', 1, 0]] },
  ADHY: { sys: 'WR', name: 'Andheri sidings', mr: 'अंधेरी साइडिंग', tracks: [['1', '327967082', 1, 0]] },
  GMWY: { sys: 'WR', name: 'Goregaon sidings', mr: 'गोरेगाव साइडिंग', tracks: [['1', '807592602', -1, 0]] },
  KILY: { sys: 'WR', name: 'Kandivli car shed', mr: 'कांदिवली कारशेड', tracks: [['1', '807612572', 1, 0], ['3', '376228799', -1, 0], ['4', '807612574', -1, 0]] },
  DICY: { sys: 'WR', name: 'Dahisar sidings', mr: 'दहिसर साइडिंग', tracks: [['1', '327784844', -1, 0], ['2', '327784845', -1, 0]] },
  BYRY: { sys: 'WR', name: 'Bhayandar sidings', mr: 'भाईंदर साइडिंग', tracks: [['1', '1353635679', 1, 0]] },
  NSPY: { sys: 'WR', name: 'Nallasopara sidings', mr: 'नालासोपारा साइडिंग', tracks: [['1', '431447474', -1, 0]] },
  VRY: { sys: 'WR', name: 'Virar car shed', mr: 'विरार कारशेड', tracks: [['1', '807638419', 1, 0], ['2', '807638417', -1, 0]] },
}; // prettier-ignore
