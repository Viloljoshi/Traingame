// Street lamps along the main roads: posts at both kerbs in turn, their heads glowing by night. The pools of light are in the road's own shader.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { U } from '../kit/uniforms.js';

/** metres between two lamps on the same side; the other side stands half a step further */
export const LAMP_STEP = 34;
const HEIGHT = 8.4;
const ARM = 1.9;
/** what a street lamp does to the ground: x metres from the left edge, y metres along, w width */
export const POOLS = `
  vec3 pools(vec2 at,float w){
    float l=abs(fract(at.y/${LAMP_STEP}.+.5)-.5)*${LAMP_STEP}.,r=abs(fract(at.y/${LAMP_STEP}.)-.5)*${LAMP_STEP}.;
    float a=l*l*.012+(at.x-1.2)*(at.x-1.2)*.02,b=r*r*.012+(w-1.2-at.x)*(w-1.2-at.x)*.02;
    return vec3(1.,.82,.56)*(exp(-a)+exp(-b)+.12);
  }`;
let made = null;
function shapes() {
  if (made) return made;
  const flat = (g) => g.toNonIndexed().deleteAttribute('uv');
  const pole = flat(new THREE.CylinderGeometry(0.06, 0.1, HEIGHT, 5, 1, true).translate(0, HEIGHT / 2, 0));
  const arm = flat(new THREE.BoxGeometry(0.07, 0.07, ARM).translate(0, HEIGHT, ARM / 2));
  const head = flat(new THREE.BoxGeometry(0.26, 0.09, 0.7).translate(0, HEIGHT, ARM));
  const glow = new THREE.MeshLambertMaterial({ color: '#d9d9d2', emissive: '#ffd9a0' });
  // the lamps go on with the night
  glow.onBeforeCompile = (s) => {
    s.uniforms.uNight = U.uNight;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=uNight*3.;');
  };
  made = { post: mergeGeometries([pole, arm]), head, steel: new THREE.MeshLambertMaterial({ color: '#7e8583' }), glow };
  return made;
}
/**
 * @param {{x: number, y: number, z: number, a: number}[]} spots feet of the lamps, a is the way the arm reaches (map angle)
 * @returns {THREE.InstancedMesh[]}
 */
export function lamps(spots, X, Y) {
  if (!spots.length) return [];
  const { post, head, steel, glow } = shapes();
  const [M, Q, up, one] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 1, 1)];
  return [
    [post, steel],
    [head, glow],
  ].map(([g, m]) => {
    const mesh = new THREE.InstancedMesh(g, m, spots.length);
    // the arm lies along local +z, which is the map's angle -90 degrees
    spots.forEach((p, i) => mesh.setMatrixAt(i, M.compose(new THREE.Vector3(p.x - X, p.z, -(p.y - Y)), Q.setFromAxisAngle(up, p.a + Math.PI / 2), one)));
    mesh.position.set(X, 0, -Y);
    mesh.userData.shared = true;
    mesh.computeBoundingSphere();
    return mesh;
  });
}
/** feet of the lamps along samples {x, y, z, tx, ty, d} of a road w metres wide */
export function lampsAlong(S, w, out = 0.7) {
  const spots = [];
  const half = LAMP_STEP / 2;
  for (let i = 1; i < S.length; i++) {
    const [a, b] = [S[i - 1], S[i]];
    for (let k = Math.ceil(a.d / half); k * half < b.d; k++) {
      const f = (k * half - a.d) / (b.d - a.d || 1);
      const left = k % 2 === 0 ? 1 : -1;
      const o = left * (w / 2 + out);
      const [x, y, z] = ['x', 'y', 'z'].map((c) => a[c] + (b[c] - a[c]) * f);
      spots.push({ x: x - b.ty * o, y: y + b.tx * o, z, a: Math.atan2(b.ty, b.tx) - (left * Math.PI) / 2 });
    }
  }
  return spots;
}
