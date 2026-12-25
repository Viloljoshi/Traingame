// The few materials all stations share. After dark the places near lamps light up: how much stands in the fourth channel of the vertex colours.
import * as THREE from 'three';
import { canvasTex } from '../mesher.js';
import { pavingTex, weathered } from '../textures.js';
import { U } from '../uniforms.js';
import { sharedSheet } from './signArt.js';

/** adds the light of the station's lamps to a material whose vertex colours carry it */
function lamplit(mat, warm = 'vec3(1.,.94,.82)', gain = 0.55) {
  const before = Object.hasOwn(mat, 'onBeforeCompile') ? mat.onBeforeCompile : null;
  mat.onBeforeCompile = (s, r) => {
    before?.call(mat, s, r);
    s.uniforms.uNight = U.uNight;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vColor.a*uNight*${gain.toFixed(2)}*${warm};`);
  };
  mat.customProgramCacheKey = () => `lamplit${gain}${warm}${before ? 'w' : ''}`;
  return mat;
}
/** corrugated sheet, 4 m wide and high: ribs across its length, joints, bolts and a little rust */
function paintSheet(g, w) {
  let s = 77;
  const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let x = 0; x < w; x++) {
    const v = Math.round(214 + 34 * Math.sin((x / w) * Math.PI * 2 * 20));
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(x, 0, 1, w);
  }
  for (let i = 0; i < 90; i++) {
    const [x, y, l] = [R() * w, R() * w, 40 + R() * 160];
    const c = g.createLinearGradient(0, y, 0, y + l);
    c.addColorStop(0, `rgba(122,72,40,${(0.1 + R() * 0.16).toFixed(2)})`);
    c.addColorStop(1, 'rgba(122,72,40,0)');
    g.fillStyle = c;
    g.fillRect(x, y, 3 + R() * 10, l);
  }
  for (const y of [0, w / 2]) {
    g.fillStyle = 'rgba(60,52,44,.45)';
    g.fillRect(0, y, w, 4);
    g.fillStyle = 'rgba(90,60,40,.7)';
    for (let x = 6; x < w; x += 25.6) g.fillRect(x, y + 10, 4, 4);
  }
  g.fillStyle = 'rgba(70,66,60,.35)';
  for (const x of [2, w / 2]) g.fillRect(x, 0, 3, w);
}

let shared;
/** @returns {Record<string, THREE.Material>} materials by the name of the kit they belong to; made once */
export function materials() {
  if (shared) return shared;
  const both = { vertexColors: true, side: THREE.DoubleSide };
  shared = {
    frame: lamplit(weathered(new THREE.MeshLambertMaterial(both), U)),
    sheet: lamplit(weathered(new THREE.MeshLambertMaterial({ ...both, map: canvasTex(512, 512, paintSheet, { repeat: true }) }), U)),
    floor: lamplit(new THREE.MeshLambertMaterial({ ...both, map: pavingTex() })),
    small: lamplit(new THREE.MeshLambertMaterial(both), 'vec3(1.,.94,.83)'),
    sign: lamplit(new THREE.MeshLambertMaterial({ ...both, map: sharedSheet() }), 'vec3(1.,.95,.86)', 0.75),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  };
  return shared;
}
/** material for a station's own boards */
export const nameMaterial = (map) => lamplit(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map }), 'vec3(1.,.96,.88)', 0.8);
/** lamps glow faintly by day and fully at night */
export const lampsAt = (night) => materials().glow.color.setScalar(0.4 + 0.75 * night);
