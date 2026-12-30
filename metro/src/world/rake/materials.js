// The materials of the trains. One program each for body, glass and markings serves all rakes; colours and patterns are uniforms.
import * as THREE from 'three';
import { U } from '../../kit/uniforms.js';
import * as G from './glsl.js';
import { colourOf } from './looks.js';
import { frontPictures } from './frontPaint.js';

const FAR = 99;
const patch = (text, pairs) =>
  pairs.reduce((s, [a, b]) => {
    if (!s.includes(a)) throw new Error(`rake material: ${a} not found`);
    return s.replace(a, () => b);
  }, text);

/** smooth random fields that repeat without a seam, one in each channel: broad, middling, fine */
let noise = null;
function noiseMap() {
  if (noise) return noise;
  const N = 256;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const field = (cells) => {
    const grid = Float32Array.from({ length: cells * cells }, rnd);
    const at = (i, j) => grid[((j + cells) % cells) * cells + ((i + cells) % cells)];
    const ease = (t) => t * t * (3 - 2 * t);
    return (x, y) => {
      const [u, v] = [(x / N) * cells, (y / N) * cells];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const [a, b] = [ease(u - i), ease(v - j)];
      return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
    };
  };
  const layers = [8, 16, 32, 64, 128].map(field);
  const mix = [
    [0, 0.1, 0.2, 0.3, 0.4],
    [0.45, 0.28, 0.15, 0.08, 0.04],
    [0.1, 0.3, 0.3, 0.2, 0.1],
  ];
  const data = new Uint8Array(N * N * 4).fill(255);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const l = layers.map((f) => f(x, y));
      mix.forEach((m, k) => (data[(y * N + x) * 4 + k] = 255 * m.reduce((s, w, i) => s + w * l[i], 0)));
    }
  noise = new THREE.DataTexture(data, N, N);
  Object.assign(noise, {
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    magFilter: THREE.LinearFilter,
    minFilter: THREE.LinearMipmapLinearFilter,
    generateMipmaps: true,
    anisotropy: 4,
  });
  noise.needsUpdate = true;
  return noise;
}

/** the bands of a look as uniform arrays */
function bandUniforms(rake, look) {
  const [A, B, C, D] = [[], [], [], []];
  const c = new THREE.Color();
  for (let i = 0; i < G.BANDS; i++) {
    const b = look.bands[i];
    const f = b?.f ?? b?.y;
    const [r, x] = [b?.r ?? [50, 51], b?.x ?? [-FAR, FAR]];
    A.push(b ? new THREE.Vector4(...b.y, ...f) : new THREE.Vector4());
    B.push(new THREE.Vector4(...r, ...x));
    c.set(b ? colourOf(rake, b.c) : '#000');
    C.push(new THREE.Vector4(c.r, c.g, c.b, b?.rough ?? 0.3));
    D.push(new THREE.Vector3(b?.slant ?? 0, b ? { cab: 1, mid: -1 }[b.who] || 0 : 9, b?.both ? 1 : 0));
  }
  return { uBandA: { value: A }, uBandB: { value: B }, uBandC: { value: C }, uBandD: { value: D } };
}

const VERTEX = [
  ['#include <common>', G.VERT_HEAD],
  ['#include <beginnormal_vertex>', G.VERT_NORMAL],
  ['#include <begin_vertex>', G.VERT_BODY],
];
const COLOURED = [...VERTEX, ['#include <color_vertex>', G.VERT_COLOUR]];

function dressed(m, key, uniforms, vertex, fragment) {
  m.customProgramCacheKey = () => `metro-rake-${key}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = patch(s.vertexShader, vertex);
    s.fragmentShader = patch(s.fragmentShader, fragment);
  };
  return m;
}

function bodyMaterial(own) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.5 });
  m.shadowSide = THREE.BackSide; // the far faces throw the shadow: the lit skin then never shades itself
  return dressed(m, 'body', own, COLOURED, [
    ['#include <common>', G.BODY_HEAD],
    ['#include <color_fragment>', G.BODY_COLOUR],
    ['#include <roughnessmap_fragment>', G.BODY_ROUGH],
    ['#include <metalnessmap_fragment>', G.BODY_METAL],
    ['#include <normal_fragment_begin>', G.BODY_BUMP],
    ['#include <emissivemap_fragment>', G.BODY_GLOW],
    ['#include <aomap_fragment>', G.BODY_SHADE],
  ]);
}
function glassMaterial(own) {
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.04,
    metalness: 0,
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  return dressed(m, 'glass', own, COLOURED, [
    ['#include <common>', G.FRAG_HEAD],
    ['#include <color_fragment>', G.GLASS_COLOUR],
    ['#include <opaque_fragment>', G.GLASS_OUT],
    ['#include <premultiplied_alpha_fragment>', ''],
  ]);
}
function depthMaterial(own) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  return dressed(
    m,
    'depth',
    own,
    [
      ['#include <common>', G.VERT_HEAD],
      ['#include <begin_vertex>', G.VERT_DEPTH],
    ],
    [],
  );
}

/** markings and displays of one train: its signs are its own, the rest is the rake's */
export function marksMaterial(set, sign) {
  const m = new THREE.MeshStandardMaterial({
    map: set.sheet,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    roughness: 0.4,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -4,
  });
  return dressed(m, 'marks', { ...set.own, uSign: { value: sign } }, COLOURED, [
    ['#include <common>', `${G.FRAG_HEAD}\nuniform sampler2D uSign;`],
    ['#include <map_fragment>', G.MARK_COLOUR],
    ['#include <color_fragment>', ''],
    ['#include <emissivemap_fragment>', G.MARK_GLOW],
  ]);
}

let glow = null;
const glowMaterial = () =>
  (glow ??= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: G.GLOW_VERT, fragmentShader: G.GLOW_FRAG }));

/**
 * The materials all trains of one rake share.
 * @param {object} nose shape of the front (nose.js), which the picture of the front is drawn for
 * @param {THREE.Texture} sheet markings of the rake
 */
export function materialsOf(rake, look, nose, sheet, panBase) {
  const front = frontPictures(rake, look, nose);
  const { metal, rough, brushed, ribs } = look.finish;
  const own = {
    uWet: U.uWet,
    uNoise: { value: noiseMap() },
    uPlug: { value: look.door.type === 'hung' ? 0 : 0.075 },
    uPan: { value: panBase },
    uFinish: { value: new THREE.Vector4(metal, rough, brushed, ribs[1] > ribs[0] ? 1 : 0) },
    uDoors: { value: look.door.painted ? 1 : 0 },
    uRibs: { value: new THREE.Vector3(...ribs) },
    uFront: { value: front.paint },
    uFrontData: { value: front.data },
    ...bandUniforms(rake, look),
  };
  const set = { own, sheet, body: bodyMaterial(own), glass: glassMaterial(own), depth: depthMaterial(own), glow: glowMaterial() };
  set.dispose = () => {
    for (const k of ['body', 'glass', 'depth']) set[k].dispose();
    for (const t of [front.paint, front.data, sheet]) t.dispose();
  };
  return set;
}
