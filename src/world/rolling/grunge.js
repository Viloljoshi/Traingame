// Wear shared by every coach: one tile of rain runs, blotches and specks, and one of the slight waves in welded sheet steel.
import * as THREE from 'three';

const N = 512;
const hash = (x, y, s) => {
  let h = (x * 374761393 + y * 668265263 + s * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const ease = (t) => t * t * (3 - 2 * t);
/** smooth noise that repeats after nx by ny cells */
function noise(u, v, nx, ny, s) {
  const [x, y] = [u * nx, v * ny];
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [a, b] = [ease(x - i), ease(y - j)];
  const at = (p, q) => hash(((p % nx) + nx) % nx, ((q % ny) + ny) % ny, s);
  return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
}
const layers = (u, v, nx, ny, s, n) => {
  let [sum, amp, all] = [0, 1, 0];
  for (let k = 0; k < n; k++) {
    sum += noise(u, v, nx << k, ny << k, s + k) * amp;
    all += amp;
    amp *= 0.55;
  }
  return sum / all;
};
const tile = (data, o = {}) => {
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = o.anisotropy ?? 4;
  t.needsUpdate = true;
  return t;
};
/** a small steady run of chances */
function dice(seed) {
  let n = 0;
  return () => hash(n++, seed * 7, seed);
}
/** rain runs: thin dark threads that start sharp and die away downwards, no two alike, over a few broad faint ones */
function threads() {
  const out = new Float32Array(N * N);
  const roll = dice(17);
  const thread = (wide, long, dark) => {
    const [x0, y0] = [roll() * N, roll() * N];
    const bend = (roll() - 0.5) * wide * 2;
    const reach = Math.ceil(wide * 2.5);
    for (let k = 0; k < long; k++) {
      const t = k / long;
      const fade = Math.min(1, t * 14) * (1 - t) ** 1.4 * (0.75 + 0.25 * noise(t, 0, 9, 1, Math.floor(x0)));
      const x = x0 + bend * Math.sin(t * 5 + x0);
      const w = wide * (0.7 + 0.3 * Math.sin(t * 7 + y0));
      const row = ((Math.floor(y0 - k) % N) + N) % N;
      for (let i = -reach; i <= reach; i++) {
        const d = (Math.floor(x) + i + 0.5 - x) / w;
        const at = row * N + ((((Math.floor(x) + i) % N) + N) % N);
        out[at] = 1 - (1 - out[at]) * (1 - dark * fade * Math.exp(-d * d));
      }
    }
  };
  for (let i = 0; i < 26; i++) thread(9 + roll() * 16, N * (0.3 + roll() * 0.6), 0.1 + roll() * 0.14);
  for (let i = 0; i < 120; i++) thread(0.8 + roll() * roll() * 3, N * (0.06 + roll() * roll() * 0.7), 0.2 + roll() * 0.7);
  return out;
}
let made = null;
/** @returns {{grunge: THREE.Texture, waves: THREE.Texture}} red: runs down the side, green: blotches, blue: flakes; and slopes of the sheet */
export function wearMaps() {
  if (made) return made;
  const g = new Uint8Array(N * N * 4);
  const w = new Uint8Array(N * N * 4);
  const height = new Float32Array(N * N);
  const run = threads();
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const [u, v] = [i / N, j / N];
      const k = (j * N + i) * 4;
      const blot = layers(u, v, 5, 5, 51, 5);
      g[k] = 255 * Math.min(1, run[j * N + i]);
      g[k + 1] = 255 * Math.max(0, Math.min(1, (blot - 0.28) * 2.2));
      g[k + 2] = 255 * layers(u, v, 14, 14, 71, 4);
      g[k + 3] = 255;
      height[j * N + i] = layers(u, v, 4, 5, 91, 2) + 0.04 * noise(u, v, 24, 24, 95);
    }
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const k = (j * N + i) * 4;
      const at = (p, q) => height[((q + N) % N) * N + ((p + N) % N)];
      w[k] = 128 + 127 * Math.max(-1, Math.min(1, (at(i + 1, j) - at(i - 1, j)) * 14));
      w[k + 1] = 128 + 127 * Math.max(-1, Math.min(1, (at(i, j + 1) - at(i, j - 1)) * 14));
      w[k + 2] = 128;
      w[k + 3] = 255;
    }
  made = { grunge: tile(g), waves: tile(w) };
  return made;
}
