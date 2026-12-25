// The bloom round lit lamps: soft points in front of headlights, tail lamps and flashers, seen only from the side they shine to.
import * as THREE from 'three';
import { LAMPS } from '../faces.js';

const MOST = 300;
const HEAD = [1, 0.93, 0.78];
const TAIL = [1, 0.07, 0.03];
const AMBER = [1, 0.62, 0.12];
const BRIGHT = [0, 0.45, 1]; // headlight off, dipped, full

/**
 * Each glow is drawn a good metre nearer along the line of sight, so the raked front round its own lamp does not cut it in half;
 * anything further in front still hides it.
 */
export class Glows {
  constructor(scene) {
    const g = new THREE.BufferGeometry();
    this.at = new THREE.BufferAttribute(new Float32Array(MOST * 3), 3);
    this.tint = new THREE.BufferAttribute(new Float32Array(MOST * 4), 4);
    for (const a of [this.at, this.tint]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.at);
    g.setAttribute('tint', this.tint);
    this.high = { value: 900 };
    this.points = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uH: this.high },
        vertexShader:
          'attribute vec4 tint; varying vec3 c; uniform float uH; void main() { c = tint.rgb; vec4 m = modelViewMatrix * vec4(position, 1.); m.xyz *= 1. - min(.5, 1.1 / length(m.xyz)); gl_Position = projectionMatrix * m; gl_PointSize = clamp(uH * tint.w / -m.z, 2.5, 260.); }',
        fragmentShader:
          'varying vec3 c; void main() { float d = length(gl_PointCoord - .5) * 2.; float k = max(0., 1. - d); gl_FragColor = vec4(c * (k * k * k * .55 + pow(k, 9.) * .9), 1.); }',
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
  }
  begin(cam, night, H) {
    this.n = 0;
    this.cam = cam;
    this.night = night;
    this.high.value = H;
  }
  /**
   * lamp `ahead` of the car's middle (towards the end it shines from), `side` to that end's left, `up` over the rail; placed with
   * the car's own matrix, which leans with cant and sway and points to the outer end of the last car
   */
  put(f, end, ahead, side, up, colour, power, size, focus) {
    if (this.n >= MOST || power <= 0) return;
    const e = f.m.elements;
    const [dx, dy] = [f.dx * end, f.dy * end];
    const x = e[0] * ahead + e[4] * up - e[8] * side + e[12];
    const y = -(e[2] * ahead + e[6] * up - e[10] * side + e[14]);
    const z = e[1] * ahead + e[5] * up - e[9] * side + e[13];
    const [ex, ey, ez] = [this.cam.x - x, -this.cam.z - y, this.cam.y - z];
    const d = Math.hypot(ex, ey, ez) || 1;
    const facing = (ex * dx + ey * dy) / d;
    if (facing <= 0.02) return;
    const k = power * (0.12 + 0.88 * facing ** focus);
    this.at.setXYZ(this.n, x, z, -y);
    this.tint.setXYZW(this.n++, colour[0] * k, colour[1] * k, colour[2] * k, size * (0.6 + 0.4 * facing));
  }
  /** all lamps of one end of a train; `half` is half the car's length */
  train(f, front, face, half, lights, flash) {
    const q = LAMPS[face];
    if (!q) return;
    const n = this.night;
    const end = front ? 1 : -1;
    const lamp = ([back, side, up], colour, power, size, focus) => this.put(f, end, half - 0.12 - back + 0.1, side, up, colour, power, size, focus);
    if (front) {
      lamp(q.head, HEAD, BRIGHT[lights] * (0.55 + n * 1.3), (lights > 1 ? 1.3 : 0.9) + n * 2.2, 6);
      if (flash) lamp(q.flash, AMBER, 0.9 + n * 0.6, 0.8 + n, 1.5);
      return;
    }
    const [back, side, up] = q.tail;
    lamp([back, side, up], TAIL, 0.5 + n * 0.7, 0.3 + n * 0.55, 2);
    lamp([back, -side, up], TAIL, 0.5 + n * 0.7, 0.3 + n * 0.55, 2);
  }
  end() {
    this.points.geometry.setDrawRange(0, this.n);
    this.at.needsUpdate = this.tint.needsUpdate = true;
  }
}
