// Everything flat in a tile: streets with footpaths and lane markings, flyovers on columns, railway lines, parks.
import * as THREE from 'three';
import { Mesher } from '../kit/mesher.js';
import { Lofter } from '../kit/loft.js';
import { groundMaterial } from '../kit/landcolour.js';
import { surface } from '../kit/water.js';
import { U } from '../kit/uniforms.js';
import { lamps, lampsAlong, POOLS } from './lamps.js';

const LANE = 3.3;
const FLY = 0.9; // metres over the ground from which a road is a flyover
const HOP = 22;
const PARK_MAX = 45;
let mats = null;

/** asphalt worn along the wheel tracks, painted lines, all from the distance across: uv.x metres from the left edge, uv.y metres along */
function roadMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 road;varying vec3 vRoad;varying vec2 vAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoad=road;vAt=uv;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vRoad;varying vec2 vAt;uniform float uWet,uNight;${POOLS}
        float h2(vec2 p){p=mod(p,512.);return fract(sin(dot(p,vec2(12.9,78.2)))*4375.5);}
        float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        /* vRoad: width, 1 one way, 1 markings */
        float px=max(fwidth(vAt.x),fwidth(vAt.y));float fine=1.-smoothstep(.05,.6,px);
        float w=vRoad.x,lanes=max(1.,floor(w/${LANE}+.15));float lw=w/lanes;float q=vAt.x/lw;float inl=fract(q)-.5;
        float grit=n2(vAt*9.)*fine+.5*(1.-fine);float patch_=n2(vec2(vAt.x*.35,vAt.y*.06));
        vec3 c=diffuseColor.rgb*(.84+.2*grit+.18*patch_);
        c*=1.+.1*exp(-pow((abs(inl)-.24)*9.,2.));c*=1.-.14*exp(-pow(inl*8.,2.));
        float near_=min(fract(q),1.-fract(q))*lw;float k=floor(q+.5);
        float edge=min(vAt.x,w-vAt.x);
        float dash=step(fract(vAt.y/9.),.36);float mid=step(abs(k-floor(lanes*.5+.01)),.1)*(1.-vRoad.y);
        float line_=step(near_,.07)*step(.5,k)*step(k,lanes-.5)*mix(dash,1.,mid);
        line_=max(line_,step(abs(edge-.35),.07));
        float worn=.45+.5*n2(vAt*vec2(2.,.7));
        c=mix(c,mix(vec3(.62,.61,.56),vec3(.66,.5,.12),step(abs(w-vAt.x-.35),.09)*vRoad.y),line_*vRoad.z*worn*(1.-smoothstep(.1,.5,px)));
        diffuseColor.rgb=c*(1.-.35*uWet);`,
      )
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*pools(vAt,vRoad.x)*mix(.3,.85,vRoad.z)*uNight;');
  };
  return m;
}
export function streetMaterials(water) {
  mats ??= {
    road: roadMaterial(),
    flat: new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    park: Object.assign(groundMaterial(), { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    body: new THREE.MeshLambertMaterial({ vertexColors: true }),
  };
  mats.water = water; // of this drive's sky
  return mats;
}
const readPairs = (a, from, X, Y) => {
  const P = [];
  for (let i = from; i < a.length; i += 2) P.push([X + a[i] / 10, Y + a[i + 1] / 10]);
  return P;
};
const readTriples = (a, from, X, Y) => {
  const P = [];
  for (let i = from; i < a.length; i += 3) P.push([X + a[i] / 10, Y + a[i + 1] / 10, a[i + 2] / 10]);
  return P;
};
/** places along a road with directions and lengths; long legs are split so that the road lies on the ground */
function along(P, z) {
  const Q = [P[0]];
  for (let i = 1; i < P.length; i++) {
    const n = z ? Math.max(1, Math.ceil(Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) / HOP)) : 1;
    for (let k = 1; k <= n; k++) Q.push(P[i].map((v, c) => P[i - 1][c] + ((v - P[i - 1][c]) * k) / n));
  }
  let d = 0;
  return Q.map((p, i) => {
    const [a, b] = [Q[Math.max(0, i - 1)], Q[Math.min(Q.length - 1, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    if (i) d += Math.hypot(p[0] - Q[i - 1][0], p[1] - Q[i - 1][1]);
    return { x: p[0], y: p[1], z: z ? z(p[0], p[1]) : p[2], tx: (b[0] - a[0]) / l, ty: (b[1] - a[1]) / l, half: 0, d };
  });
}
function paved(q, S, w, up, hex, one, marks) {
  const from = q.p.length / 3;
  q.loft(S, [[0, -w / 2, up], [0, w / 2, up]], hex, { u: [w, 0] }); // prettier-ignore
  q.road ??= [];
  for (let i = from; i < q.p.length / 3; i++) q.road.push(w, one, marks);
}
/** kerb and footpath on both sides */
function paths(q, S, w, wide) {
  const h = 0.32;
  for (const e of [1, -1]) {
    const shape = [
      [0, e * (w / 2 + wide), 0.02],
      [0, e * (w / 2 + wide), h],
      [0, e * (w / 2 + 0.16), h],
      [0, (e * w) / 2, h],
      [0, (e * w) / 2, 0.05],
    ];
    q.loft(S, e > 0 ? shape.reverse() : shape, e > 0 ? ['#8f8a7c', '#a49f92', '#857f72', '#77716a'] : ['#77716a', '#857f72', '#a49f92', '#8f8a7c']);
  }
}
function flyover(q, S, w, land, stood) {
  const e = w / 2 + 0.35;
  const under = (s) => Math.min(1.7, Math.max(0.3, s.z - land(s.x, s.y)));
  const shape = [
    [0, e, 1.0],
    [0, e, -5],
    [0, -e, -5],
    [0, -e, 1.0],
  ];
  const low = (s, h) => (h < 0 ? -under(s) : h);
  q.loft(S, shape, ['#a5a298', '#7f7c74', '#a5a298'], { high: low });
  q.loft(S, [[0, -e, 1.0], [0, -e + 0.25, 1.0], [0, -e + 0.25, 0.05]], '#b5b2a8'); // prettier-ignore
  q.loft(S, [[0, e - 0.25, 0.05], [0, e - 0.25, 1.0], [0, e, 1.0]], '#b5b2a8'); // prettier-ignore
  let last = -99;
  for (const s of S) {
    const g = land(s.x, s.y);
    const rise = s.z - g;
    if (rise > 3.2 && s.d - last > 24 && stood(s.x, s.y)) {
      last = s.d;
      q.column(s.x, s.y, g - 1, s.z - 1.6, 0.8, 0.8, 10, '#98958c');
      q.box(s.x, s.y, s.z - 2.4, 1.6, w * 0.7, 0.9, Math.atan2(s.ty, s.tx), '#a09d94');
    } else if (rise <= 3.2) q.box(s.x, s.y, g - 0.5, 13, w + 0.4, Math.max(0.1, rise - 0.6), Math.atan2(s.ty, s.tx), '#918d82');
  }
}
/** main roads: the lit, marked ones; the parts that rise become flyovers */
function mainRoad(q, a, X, Y, land) {
  const [w, one] = [a[0] / 10, a[1]];
  const S = along(readTriples(a, 3, X, Y));
  const high = S.map((s) => s.z - land(s.x, s.y) > FLY);
  for (let i = 0; i + 1 < S.length;) {
    let j = i + 1;
    while (j + 1 < S.length && high[j] === high[i]) j++;
    const part = S.slice(i, j + 1);
    paved(q.road, part, w, high[i] ? 0.03 : 0.24, '#565552', one, 1);
    q.lamps.push(...lampsAlong(part, w, high[i] ? 0.2 : 0.7));
    if (high[i]) flyover(q.body, part, w, land, () => true);
    else paths(q.flat, part, w, a[2] > 2 ? 2.2 : 1.5);
    i = j;
  }
}
function railwayLine(q, a, X, Y) {
  const S = along(readTriples(a, 0, X, Y));
  q.flat.loft(S, [[0, -2.3, -0.7], [0, -1.5, -0.24], [0, 1.5, -0.24], [0, 2.3, -0.7]], ['#6a6257', '#5d564c', '#6a6257']); // prettier-ignore
  for (const o of [-0.838, 0.838]) q.flat.loft(S, [[0, o - 0.05, -0.2], [0, o - 0.05, 0], [0, o + 0.05, 0], [0, o + 0.05, -0.2]], ['#5a4030', '#9a8f84', '#5a4030']); // prettier-ignore
}
function park(m, P, land) {
  const tone = new THREE.Color('#6f7350').toArray();
  const at = new Map();
  const vert = (p) => {
    const k = `${p[0]}_${p[1]}`;
    if (!at.has(k)) at.set(k, m.vert(p[0], p[1], land(p[0], p[1]) + 0.1, 0, 0, 1, tone));
    return at.get(k);
  };
  const cut = (t) => {
    const len = [0, 1, 2].map((i) => Math.hypot(t[(i + 1) % 3][0] - t[(i + 2) % 3][0], t[(i + 1) % 3][1] - t[(i + 2) % 3][1]));
    const k = len.indexOf(Math.max(...len));
    if (len[k] < PARK_MAX) return void m.i.push(...t.map(vert));
    const [p, a, b] = [t[k], t[(k + 1) % 3], t[(k + 2) % 3]];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    cut([p, a, mid]);
    cut([p, mid, b]);
  };
  for (const t of THREE.ShapeUtils.triangulateShape(
    P.map((p) => new THREE.Vector2(...p)),
    [],
  )) {
    const [a, b, c] = t.map((k) => P[k]);
    cut((b[0] - a[0]) * (c[1] - a[1]) > (b[1] - a[1]) * (c[0] - a[0]) ? [a, b, c] : [a, c, b]);
  }
}
/** @returns {THREE.Mesh[]} ground, roads, parks, lamps of one tile */
export function streets(d, X, Y, land, water) {
  const M = streetMaterials(water);
  const spots = [];
  const q = { road: new Lofter(X, Y), flat: new Lofter(X, Y), body: new Lofter(X, Y), park: new Mesher(X, Y) };
  for (const a of d.g) park(q.park, readPairs(a, 0, X, Y), land);
  for (const a of d.r) {
    const S = along(readPairs(a, 2, X, Y), land);
    paved(q.road, S, a[0] / 10, 0.18, '#5d5a55', 0, 0);
    paths(q.flat, S, a[0] / 10, 0.9);
  }
  for (const a of d.m) mainRoad({ ...q, lamps: spots }, a, X, Y, land);
  for (const a of d.s) railwayLine(q, a, X, Y);
  const res = [];
  for (const [k, m] of Object.entries({ ...q, water: surface(d.w, X, Y) })) {
    if (m.empty) continue;
    const mesh = m.mesh(M[k], { cast: k === 'body' });
    if (k === 'road') mesh.geometry.setAttribute('road', new THREE.Float32BufferAttribute(m.road, 3));
    res.push(mesh);
  }
  return [...res, ...lamps(spots, X, Y)];
}
