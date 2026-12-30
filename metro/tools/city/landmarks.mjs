// What is known about single buildings and housing complexes beyond their outline on the map: height, kind and colours.
// Heights: Wikipedia, "List of tallest buildings in Mumbai" and "... in Thane"; places and outlines: OpenStreetMap. Colours are read off photographs where there are any
// (Hiranandani, Imperial, Exchange, ICICI, Oberoi Mall, Sky City, corporation building, Vashi, Phoenix Kurla) and are otherwise the usual ones of that builder.

/**
 * @typedef {Object} Known
 * @property {number|number[]} [h] metres, or the range its towers lie in
 * @property {string} s how it is built: res, lux, glass, neo, site, spire, stone, mall, slab, dome, mosque, temple, church, bowl, hall
 * @property {string} [c] walls, @property {string} [g] glass or second colour
 * @property {number[]} [a] square metres a footprint must have to count, @property {number[]} [at] latitude, longitude and kilometres round it
 * @property {number} [n] most towers there are, @property {string} [sign] words on the building
 */
const WHITE = '#e6e5df';
const CREAM = '#e2d3b4';
const STONE = '#d8c49f';
const SAND = '#cdb48c';
const GREY = '#c3c7c9';
const TEAL = '#4f8f92';
const BLUE = '#4d7fa8';
const DEEP = '#2f4d66';
const SMOKE = '#55636c';
const BRONZE = '#6a5a4a';
const TOWER = [330, 3200];

/** beside a tower of that name, never the tower itself */
export const NOT = /club|school|college|temple|mandir|tennis|gym|parking|ticket|security|transit|bus st|sales|office$|garden$|compound|water tank/i;
/** complexes: every big outline without floors of its own inside the named place, or the building of that name, gets this. @type {[RegExp, Known][]} */
export const KNOWN = [
  // Thane and Ghodbunder Road
  [/^rustomjee azziano/i, { h: 156, s: 'res', c: CREAM, g: '#8a6a4a', a: TOWER, n: 12 }],
  [/^raymond ten x habitat/i, { h: 155, s: 'res', c: WHITE, g: '#b0533a', a: TOWER, n: 10 }],
  [/^raymond realty|ten x era/i, { h: 153, s: 'res', c: WHITE, g: SMOKE, a: TOWER, n: 6 }],
  [/^rosa manhattan/i, { h: 150, s: 'res', c: '#dfd8c8', g: '#7a5f49', a: TOWER, n: 3 }],
  [/^kalpataru immensa/i, { h: 150, s: 'lux', c: WHITE, g: SMOKE, a: TOWER, n: 8 }],
  [/^northern lights/i, { h: 155, s: 'lux', c: WHITE, g: BLUE, a: TOWER, n: 4 }],
  [/^parkwoods/i, { h: 156, s: 'res', c: '#e4dac6', g: '#7d8f6a', a: TOWER, n: 6 }],
  [/^piramal vaikunth/i, { h: [105, 128], s: 'lux', c: '#ddd3c0', g: '#6b5a48', a: TOWER, n: 14 }],
  [/^lodha amara/i, { h: [82, 100], s: 'res', c: '#ece8dd', g: '#9a7b57', a: [300, 1400], n: 54 }],
  [/^lodha splendora/i, { h: [70, 96], s: 'res', c: '#e7dcc4', g: '#a9764a', a: [300, 1600], n: 35 }],
  [/^lodha sterling/i, { h: 120, s: 'res', c: WHITE, g: '#80694f', a: TOWER, n: 6 }],
  [/^lodha crown/i, { h: [66, 78], s: 'res', c: '#e9dfca', g: '#b0713f', a: [300, 1500], n: 12 }],
  [/^runwal garden city|^runwal eirene/i, { h: [78, 100], s: 'res', c: '#e6d2ac', g: '#a4552f', a: TOWER, n: 18 }],
  [/^runwal pearl/i, { h: 90, s: 'res', c: '#e7dcc6', g: '#8f6a4d', a: TOWER, n: 8 }],
  [/^hiranandani estate|^hiranandani meadows|^one hiranandani/i, { h: [66, 108], s: 'neo', c: STONE, g: '#b9a27c', a: [280, 1900], n: 190 }],
  [/^hiranandani gardens/i, { h: [68, 104], s: 'neo', c: '#d9c8a6', g: '#a98f68', a: [280, 1900], n: 160 }],
  [/^kalpataru (hills|sunrise|starlight|paramount|crest|aura)/i, { h: [84, 105], s: 'res', c: '#e8e0d0', g: '#91674a', a: TOWER, n: 12 }],
  [/^rustomjee urbania|^athena, rustomjee/i, { h: [90, 125], s: 'res', c: '#e5dcc8', g: '#96704e', a: TOWER, n: 10 }],
  [/^dosti (ambrosia|imperia|west county|desire|planet)/i, { h: [90, 128], s: 'res', c: '#e8dcc3', g: '#b06b3e', a: TOWER, n: 14 }],
  [/^neelkanth woods/i, { h: [88, 150], s: 'res', c: '#dfd3bd', g: '#7a8a6a', a: TOWER, n: 9 }],
  [/^ashar (aria|edge|sapphire|residency|metro towers|maple)/i, { h: [95, 135], s: 'lux', c: WHITE, g: SMOKE, a: TOWER, n: 6 }],
  [/^sheth (vasant|avalon|zuri|beaumonte|midori)|^vasant (lawns|oasis)|^oberoi forestville/i, { h: [80, 110], s: 'res', c: '#e8dcc8', g: '#a5643e', a: TOWER, n: 12 }],
  // Worli, Lower Parel, Mahalaxmi, Tardeo, Dadar
  [/^palais royale/i, { h: 297.5, s: 'lux', c: '#cfc8bb', g: '#3e464b' }],
  [/^world one/i, { h: 280, s: 'glass', c: '#dfe3e4', g: '#7f9fb4' }],
  [/^world view/i, { h: 277.6, s: 'glass', c: '#e2e4e3', g: '#86a3b6' }],
  [/^world crest/i, { h: 223, s: 'glass', c: '#e2e4e3', g: '#86a3b6' }],
  [/^lodha (allura|parkside|trump tower|kiara|adrina|marquise)/i, { s: 'lux', c: '#e5e3dc', g: '#6d8797' }],
  [/^arav$/i, { h: 282, s: 'lux', c: '#ded9cf', g: SMOKE }],
  [/^avyan$/i, { h: 212, s: 'lux', c: '#ded9cf', g: SMOKE }],
  [/^ahan$/i, { h: 206.6, s: 'lux', c: '#ded9cf', g: SMOKE }],
  [/^one avighna park/i, { h: 260, s: 'spire', c: '#e6ddca', g: '#7b8b93' }],
  [/^the imperial$|^imperial$/i, { h: 256, s: 'spire', c: '#eef0ee', g: '#8fb4c6', a: [700, 6000], n: 2, at: [18.971, 72.813, 0.6] }],
  [/^omkar 1973/i, { h: 267, s: 'lux', c: '#e2e2de', g: '#5c7280', a: TOWER, n: 3 }],
  [/^omkar alta monte/i, { s: 'lux', c: '#e4e1d8', g: '#657a86' }],
  [/^rustomjee crown/i, { h: 260, s: 'lux', c: '#e4ddcf', g: '#6e6153', a: TOWER, n: 3 }],
  [/^nathani heights/i, { h: 262, s: 'lux', c: '#dcdedd', g: DEEP, a: TOWER, n: 1 }],
  [/^monte south/i, { h: 242, s: 'lux', c: '#dedbd2', g: '#59707d', a: TOWER, n: 2 }],
  [/^crescent bay/i, { h: [180, 239], s: 'lux', c: '#e1dfd7', g: '#6a8390', a: TOWER, n: 6 }],
  [/^celestia spaces/i, { h: 225, s: 'lux', c: '#dfddd5', g: SMOKE, a: TOWER, n: 2 }],
  [/^island city cent|^one icc|^two icc/i, { h: 223, s: 'lux', c: '#e3e0d8', g: '#5d7078', a: TOWER, n: 2 }],
  [/^lodha bellissimo/i, { h: 222, s: 'lux', c: '#e4e2da', g: '#7391a0' }],
  [/^lodha venezia/i, { h: 217, s: 'lux', c: '#e6e0d2', g: '#6f6250', a: TOWER, n: 2 }],
  [/^indiabulls sky forest/i, { h: 220, s: 'lux', c: '#dedfdc', g: '#48687c' }],
  [/^ahuja towers/i, { h: 250, s: 'lux', c: '#d8d9d6', g: '#46565f' }],
  [/^four seasons private/i, { h: 250, s: 'lux', c: '#d9d3c6', g: '#4a5359' }],
  [/^four seasons hotel/i, { h: 156, s: 'glass', c: '#d5cfc2', g: '#4a5f6b', sign: 'FOUR SEASONS' }],
  [/^kohinoor square/i, { h: 203, s: 'glass', c: '#c9ced1', g: '#3f6b86', a: TOWER, n: 2 }],
  [/^antilia/i, { h: 173, s: 'glass', c: '#cfd3d1', g: '#4d5c5c' }],
  [/^planet godrej/i, { h: 181, s: 'res', c: '#e7e2d5', g: '#8297a0', a: TOWER, n: 5 }],
  [/^shreepati arcade/i, { h: 153, s: 'res', c: '#ead9bb', g: '#a8623d' }],
  [/^the st\.? regis/i, { h: 180, s: 'glass', c: '#c9ccca', g: '#4e6b7b', sign: 'ST. REGIS' }],
  [/^marathon futurex/i, { h: 175, s: 'glass', c: '#c5cbce', g: '#4a7a94' }],
  [/^mvirdc|^world trade cent/i, { h: 156, s: 'slab', c: '#dcd6c8', g: '#5e6a70' }],
  [/^bombay stock exchange/i, { h: 118, s: 'slab', c: '#dfcfae', g: '#6a5b48', sign: 'BSE' }],
  [/^express towers|^air india building/i, { h: 105, s: 'slab', c: '#d9d5ca', g: '#59646a' }],
  // Kurla complex, Bandra
  [/^national stock exchange/i, { h: 52, s: 'glass', c: '#aeb0ab', g: '#3f8f8c', sign: 'NSE', a: [600, 9000], n: 2 }],
  [/^icici( bank)?( towers?)?$/i, { h: 55, s: 'glass', c: '#3c78b4', g: '#2f6fae', sign: 'ICICI Bank', at: [19.066, 72.868, 1.3], a: [900, 9000], n: 3 }],
  [/^bharat diamond bourse/i, { h: 42, s: 'glass', c: '#d6d2c6', g: '#5b7f86', a: [900, 14000], n: 9 }],
  [/^one bkc/i, { h: 78, s: 'glass', c: '#cbd0d2', g: '#4a7790' }],
  [/^godrej bkc/i, { h: 84, s: 'glass', c: '#c5ccd0', g: '#44708a', a: TOWER, n: 2 }],
  [/^jio world convention/i, { h: 32, s: 'mall', c: '#e0ddd4', g: '#b79b63', sign: 'JIO WORLD CONVENTION CENTRE' }],
  [/^jio world drive/i, { h: 20, s: 'mall', c: '#e6e6e2', g: '#9fb0b8', sign: 'JIO WORLD DRIVE' }],
  [/^jio world (offices|residences)/i, { h: 76, s: 'glass', c: '#d9dbda', g: '#54727f' }],
  [/^sofitel/i, { h: 60, s: 'glass', c: '#d3c7ae', g: '#6b5f46', sign: 'SOFITEL', a: [900, 9000], n: 1 }],
  [/^securities exchange board/i, { h: 42, s: 'glass', c: '#c9b99a', g: '#4d6f80', sign: 'SEBI' }],
  // Western Express Highway, Link Road
  [/^oberoi commerz iii|^commerz iii/i, { h: 225, s: 'glass', c: '#c3cacd', g: '#3c6076', a: TOWER, n: 1 }],
  [/^commerz|^oberoi commerz|^commerz 2/i, { h: 160, s: 'glass', c: '#b9c4c6', g: '#46616a', a: [900, 6000], n: 2 }],
  [/^oberoi mall/i, { h: 27, s: 'mall', c: '#4f7f6a', g: '#386a58', sign: 'OBEROI MALL' }],
  [/^oberoi esquire/i, { h: 194, s: 'lux', c: '#dfdcd4', g: SMOKE, a: TOWER, n: 3 }],
  [/^oberoi exquisite/i, { h: 200, s: 'lux', c: '#e1ddd3', g: SMOKE, a: TOWER, n: 3 }],
  [/^oberoi (garden city|elysian)/i, { h: 208, s: 'lux', c: '#e2dfd6', g: '#5b7382', a: [900, 3200], n: 5, at: [19.17, 72.86, 3] }],
  [/^oberoi splendor/i, { h: 108, s: 'res', c: '#e8dfcb', g: '#94694a', a: TOWER, n: 7 }],
  [/^oberoi sky ?city [a-z]|^sky city by oberoi|^oberoi sky ?city$/i, { h: 220, s: 'glass', c: '#e4e6e5', g: '#4f86b4', a: TOWER, n: 8 }],
  [/sky city mall/i, { h: 26, s: 'mall', c: '#d8d6cf', g: '#3f6d8e', sign: 'SKY CITY MALL' }],
  [/^auris serenity tower/i, { h: 235, s: 'lux', c: '#e3dfd4', g: '#64798a', a: [100, 6000], n: 3 }],
  [/^inorbit/i, { h: 24, s: 'mall', c: '#d9d2c2', g: '#c4622d', sign: 'INORBIT' }],
  [/^infiniti mall/i, { h: 27, s: 'mall', c: '#dcd9d0', g: '#a63a3a', sign: 'INFINITI MALL' }],
  [/^mumbai football arena/i, { h: 14, s: 'bowl', c: '#d5d8d9', g: '#2f63a8' }],
  [/^kokilaben/i, { h: 62, s: 'glass', c: '#e2ddd0', g: '#4d8496', sign: 'KOKILABEN HOSPITAL' }],
  [/^nesco/i, { h: 62, s: 'glass', c: '#cdd3d5', g: '#47758d', a: [1200, 9000], n: 3 }],
  // Lal Bahadur Shastri Road, Kurla, Mulund, Powai
  [/^phoenix market ?city/i, { h: 27, s: 'mall', c: '#a5452f', g: '#2c4c74', sign: 'PHOENIX MARKETCITY' }],
  [/^r ?city mall/i, { h: 26, s: 'mall', c: '#d8cdb8', g: '#b1552f', sign: 'R CITY' }],
  [/^r ?mall/i, { h: 22, s: 'mall', c: '#d5c7ac', g: '#a53b34', sign: 'R MALL' }],
  [/^viviana mall/i, { h: 26, s: 'mall', c: '#e0dbd0', g: '#7a3f63', sign: 'VIVIANA MALL' }],
  [/^korum mall/i, { h: 22, s: 'mall', c: '#dcd2bd', g: '#b4562e', sign: 'KORUM' }],
  [/^(lake shore mall)/i, { h: 26, s: 'mall', c: '#e0ddd5', g: '#7a3f63', sign: 'LAKE SHORE' }],
  [/^rejuve 360/i, { h: 210, s: 'lux', c: '#e2dfd7', g: '#5f7886', a: TOWER, n: 1 }],
  [/^runwal greens/i, { h: [118, 140], s: 'res', c: '#e7dcc5', g: '#99623f', a: TOWER, n: 9 }],
  [/^runwal forest/i, { h: [140, 210], s: 'lux', c: '#e4dfd2', g: '#6c7b6a', a: TOWER, n: 8 }],
  [/^piramal revanta/i, { h: 205, s: 'lux', c: '#e0d9ca', g: BRONZE, a: TOWER, n: 4 }],
  [/^lodha (dioro|elisium|enchante|estrella|evoq|aura)/i, { h: [125, 143], s: 'res', c: '#e9e3d4', g: '#83705a' }],
  [/^kalpataru (radiance|elitus|magnus)/i, { h: [110, 145], s: 'lux', c: '#e5e0d5', g: SMOKE, a: TOWER, n: 5 }],
  [/^miraj wadala|^imax/i, { h: 30, s: 'dome', c: '#e8e8e4', g: '#b8bcbd', sign: 'IMAX' }],
  // the old town
  [/^chhatrapati shivaji maharaj terminus$/i, { h: 26, s: 'stone', c: '#d3b98c', g: '#a08a6c' }],
  [/^municipal corporation of greater/i, { h: 33, s: 'stone', c: '#c2a47c', g: '#94836e' }],
  [/^western railways? headquarters/i, { h: 25, s: 'stone', c: '#b3aa9c', g: '#e8e2d2' }],
  [/^taj mahal palace/i, { h: 30, s: 'stone', c: '#cbbda8', g: '#b05a46' }],
  [/^chhatrapati shivaji maharaj vastu/i, { h: 20, s: 'stone', c: '#c3b192', g: '#e6e1d2' }],
  [/^asiatic society town hall/i, { h: 16, s: 'hall', c: '#e6e0cf', g: '#cfc6b0' }],
  [/^wankhede stadium/i, { h: 30, s: 'bowl', c: '#dcdedd', g: '#2d5f9c' }],
  [/^brabourne stadium/i, { h: 16, s: 'bowl', c: '#e0d9c6', g: '#7c8a6e' }],
  [/^taj wellington/i, { h: 60, s: 'res', c: '#e0d4bb', g: '#6c5a45' }],
  // Navi Mumbai
  [/^vashi$/i, { h: 27, s: 'slab', c: '#e4e6e1', g: '#5f7f86', sign: 'VASHI' }],
  [/^d\.?y\.? ?patil ?s|^dy patil/i, { h: 28, s: 'bowl', c: '#e3e3df', g: '#a03a34' }],
  [/^seawoods grand central/i, { h: 28, s: 'mall', c: '#dcd9d1', g: '#4a7386', sign: 'SEAWOODS GRAND CENTRAL' }],
  [/^raghuleela mall/i, { h: 27, s: 'mall', c: '#d6cbb4', g: '#a8472f', sign: 'RAGHULEELA' }],
  [/^centurion mall/i, { h: 22, s: 'mall', c: '#d9d0bf', g: '#7d3f3a', sign: 'CENTURION' }],
];
/** kinds of public building, for those that are only named on the map. @type {[RegExp, Known][]} */
export const PUBLIC = [
  [/^(mall)$/, { h: 22, s: 'mall', c: '#d9d2c3', g: '#8c4a38' }],
  [/^(hospital)$/, { s: 'slab', c: '#e4e4de', g: '#5a8a94' }],
  [/^(hotel)$/, { s: 'glass', c: '#d3c8b2', g: '#5d6a6c' }],
  [/^(university|college|school)$/, { s: 'slab', c: SAND, g: '#8a4b34' }],
  [/^(civic|government|public|courthouse|townhall)$/, { s: 'slab', c: '#dccda9', g: '#7c5138' }],
  [/^(temple|hindu|jain)$/, { h: 9, s: 'temple', c: '#e6a86a', g: '#c8573a' }],
  [/^(mosque|muslim)$/, { h: 12, s: 'mosque', c: '#e3e8dd', g: '#3f8a62' }],
  [/^(church|cathedral|christian)$/, { h: 12, s: 'church', c: '#e9e3d3', g: '#8f4b36' }],
  [/^(stadium)$/, { h: 14, s: 'bowl', c: GREY, g: BLUE }],
  [/^(office|commercial)$/, { s: 'glass', c: GREY, g: TEAL }],
];
/** towers that have no outline on the map yet: latitude, longitude, side in metres, turn in degrees. @type {[string, number[], Known][]} */
export const DRAWN = [
  ['Hiranandani Falcon', [19.2694, 72.964, 27, 20], { h: 160, s: 'neo', c: STONE, g: '#b9a27c' }],
  ['Hiranandani Westgate', [19.2147, 72.9863, 34, 35], { h: 150, s: 'site', c: '#bcb6aa', g: '#2f7d5a' }],
];
/** pairs of wall and second colour of ordinary towers here */
export const TOWERS = [
  ['#e8e2d3', '#a0613c'],
  ['#e6e6e1', '#6d7f89'],
  ['#e3d3b2', '#8b5a3b'],
  ['#dfe0db', '#a34a34'],
  ['#ead9b8', '#b87a43'],
  ['#d9d2c4', '#5e6f64'],
  ['#e9e5da', '#7b6a58'],
  ['#dccbb0', '#94503a'],
  ['#e2e4e4', '#4f6c80'],
  ['#e8d8c4', '#7d8a5e'],
];
