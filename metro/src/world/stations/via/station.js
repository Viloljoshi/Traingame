// A whole station in the open, from the columns on the road up to the roof.
import { concourseShade, concourseSky, platformShade, platformSky, streetShade, streetSky, walkSky } from '../shade.js';
import { platforms } from './platform.js';
import { columns, lamps, roof, roofOf } from './roofs.js';
import { structure } from './structure.js';
import { concourse } from './concourse.js';
import { legs } from './legs.js';
import { facade } from './facade.js';
import { skywalks } from './skywalk.js';

/** @param {import('../kit.js').Kits} k, @param {object} p plan, @param {object} art, @param {Function} gates builds the gates of one platform */
export function* openStation(k, p, art, gates) {
  const r = roofOf(p);
  k.shade(platformShade(p), platformSky(p));
  yield* platforms(k, p, art, gates);
  yield* roof(k, p, r);
  yield* columns(k, p, r);
  yield* lamps(k, p, r);
  if (!p.low) {
    k.shade(concourseShade(p), concourseSky(p));
    yield* concourse(k, p, art);
  }
  k.shade(streetShade(p), streetSky(p));
  yield* structure(k, p);
  yield* facade(k, p, art, r);
  k.shade(null, walkSky);
  yield* legs(k, p, art);
  if (!p.low) yield* skywalks(k, p, art);
}
