// The wipers: arms that sweep over the curved glass from outside. The shape is worked out in the flat (along and up the glass) and laid on the skin, so a blade never leaves the pane.
import * as THREE from 'three';
import { Build, clamp, lerp, stuff } from './build.js';

const OUT = -0.05; // outside the glass, which lies at -0.03
const PERIOD = 1.5; // s for one stroke there and back

/** arms of a cab: where they turn, how long, and the angles (from upright, right positive) between which they go */
export function armsOf(plan) {
  const wide = plan.windows[0].b();
  const high = plan.head - plan.sill;
  const one = plan.look.wipers === 1;
  const reach = Math.min(high * 0.93, 1.22);
  const pivots = one ? [0.02] : [-wide * 0.48, wide * 0.42];
  const swing = one ? [-1.5, 1.35] : [-1.5, 0.95];
  return { pivots, low: plan.sill - 0.035, inner: reach * 0.36, outer: one ? reach : Math.min(reach, wide * 0.92), swing };
}
/** the share of the way from parked to far side (0..1) at a phase that runs on evenly */
export const strokeAt = (phase) => (1 - Math.cos(phase * 2 * Math.PI)) / 2;

/** one arm lying along +up: list of boxes [across, along, out, wide, long, thick] */
function shape(a) {
  const mid = (a.inner + a.outer) / 2;
  return [
    [0, 0, 0.004, 0.044, 0.044, 0.026],
    [0, mid / 2, -0.012, 0.018, mid, 0.01],
    [0.006, mid, -0.001, 0.013, a.outer - a.inner, 0.012],
    [0.006, mid, 0.01, 0.006, a.outer - a.inner, 0.012],
  ];
}
/** the wipers as one mesh; set(share) moves them */
export function wiperMesh(plan, material, geometryOf) {
  const arms = armsOf(plan);
  const b = new Build();
  const black = stuff('#0e0f10', 0.55);
  for (const pivot of arms.pivots) {
    b.in({ o: [pivot, 0, 0], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1] }, () => {
      for (const [x, y, z, w, l, t] of shape(arms)) b.box([x, y, z], [w, l, t], black, { r: 0.002, cell: 0.1 });
    });
  }
  const light = new Float32Array(b.count * 4).map((_, i) => [0.35, 0.2, 0.8, 0.02][i % 4]);
  const g = geometryOf(b, light);
  const rest = Float32Array.from(b.p);
  const half = rest.length / arms.pivots.length;
  const pos = g.attributes.position;
  const set = (share) => {
    const turn = lerp(arms.swing[0], arms.swing[1], clamp(share));
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    for (let i = 0; i < rest.length; i += 3) {
      const pivot = arms.pivots[Math.floor(i / half)];
      const [x, y] = [rest[i] - pivot, rest[i + 1]];
      pos.array.set(plan.at(pivot + x * c + y * s, arms.low + y * c - x * s, OUT + rest[i + 2]), i);
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
  };
  set(0);
  g.computeBoundingSphere();
  g.boundingSphere.radius += 1;
  const mesh = new THREE.Mesh(g, material);
  let phase = 0;
  /** runs while it rains, then finishes its stroke; returns the share and the phase for the glass */
  const run = (dt, on) => {
    if (!on && phase === 0) return { phase: 0, moving: false };
    phase += dt / PERIOD;
    if (phase >= 1) phase = on ? phase % 1 : 0;
    set(strokeAt(phase));
    return { phase, moving: true };
  };
  return { mesh, arms, run };
}
