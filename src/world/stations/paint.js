// Colours and small sums shared by everything that builds a station.
const cache = new Map();
const part = (hex, i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
const join = (c) =>
  `#${c
    .map((v) =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
/** two hex colours mixed, t of the second */
export function mix(a, b, t) {
  const key = `${a}${b}${t}`;
  if (!cache.has(key)) cache.set(key, join([0, 1, 2].map((i) => part(a, i) + (part(b, i) - part(a, i)) * t)));
  return cache.get(key);
}
/** lighter (k above 1) or darker */
export const shade = (hex, k) => (k > 1 ? mix(hex, '#ffffff', Math.min(1, Math.round((k - 1) * 20) / 20)) : mix('#000000', hex, Math.round(k * 20) / 20));
/** always the same number from 0 to 1 for the same place or word */
export function chance(...parts) {
  let h = 2166136261;
  for (const p of parts) for (const c of String(p)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** numbers from a to b in n equal steps, both ends included */
export const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
/** a frame on the map: `at(along, right, up)` gives the point */
export function frame(x, y, z, yaw) {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  return { x, y, z, yaw, at: (a, o, h = 0) => [x + c * a + s * o, y + s * a - c * o, z + h] };
}
/** draws a picture from the shared sheet or a board: a flat piece `w` by `h` standing at p, facing the way `yaw` points */
export function plate(kit, p, yaw, w, h, uv, hex = '#ffffff') {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const q = (o, z) => [p[0] - s * o, p[1] + c * o, p[2] + z];
  kit.quad(q(-w / 2, 0), q(w / 2, 0), q(w / 2, h), q(-w / 2, h), hex, uv);
}
/** the same seen from both sides, `t` apart */
export function board(kit, p, yaw, w, h, uv, t = 0.08, hex = '#ffffff') {
  const [c, s] = [Math.cos(yaw) * (t / 2), Math.sin(yaw) * (t / 2)];
  plate(kit, [p[0] + c, p[1] + s, p[2]], yaw, w, h, uv, hex);
  plate(kit, [p[0] - c, p[1] - s, p[2]], yaw + Math.PI, w, h, uv, hex);
}
