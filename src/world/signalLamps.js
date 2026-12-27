// The lit lamps of all signals near the train: one bright disc with a glow for each lamp that is on.
import * as THREE from 'three';
import { postOffset } from './wayside.js';
import { eachLamp } from './routeLights.js';

const LAMP = { r: new THREE.Color('#ff2414'), y: new THREE.Color('#ffa600'), g: new THREE.Color('#12f58a'), w: new THREE.Color('#e9f1ff') };
const ON = [
  [[0, 'r']],
  [[1, 'y']],
  [
    [1, 'y'],
    [3, 'y'],
  ],
  [[2, 'g']],
]; // lamp index counted from the bottom: red, yellow, green, yellow
const REACH = 1500; // metres
const MOST = 1500; // lamps at once
const EVERY = 6; // pictures between two looks at what is lit
const FIELDS = { position: 3, color: 3, dir: 3, big: 1 };

// A lamp never gets smaller than a few dots on the screen, so that it can be read from as far as a real one. It covers what is behind it instead of adding light to it,
// or it would be lost in a bright sky, and it is drawn a little nearer than it is, or its own hood and board would cover it from far away.
const VERTEX = `
attribute vec3 color, dir;
attribute float big;
varying vec3 c;
varying float f;
uniform float uH;
void main() {
  c = color;
  vec4 m = modelViewMatrix * vec4(position, 1.);
  float z = max(.01, -m.z);
  f = smoothstep(-.05, .35, dot(normalize(cameraPosition - position), dir));
  float least = uH * .0078 * mix(1., .4, smoothstep(500., 1400., z));
  gl_PointSize = max(least, projectionMatrix[1][1] * uH * .13 / z) * big * 4.2;
  gl_Position = projectionMatrix * m;
  vec4 near = projectionMatrix * vec4(m.xyz * (1. - min(.35, .5 / z + .004)), 1.);
  gl_Position.z = near.z / near.w * gl_Position.w;
}`;
const FRAGMENT = `
varying vec3 c;
varying float f;
void main() {
  float d = length(gl_PointCoord - .5) * 2.;
  float disc = smoothstep(.29, .2, d);
  float glow = pow(max(0., 1. - d), 2.6) * .7 * (1. - disc);
  vec3 lit = mix(c, vec3(1.), smoothstep(.2, 0., d) * .4) * 1.5;
  gl_FragColor = vec4((lit * disc + c * glow) * f, (disc + glow * .4) * f);
}`;

/** where the lowest lamp of a signal is, and which way the signal looks */
function placeOf(index, line, s) {
  const p = line.at(s.s, {});
  const { o } = postOffset(index, line, s.s);
  return { x: p.x + p.ty * o - p.tx * 0.2, y: p.y - p.tx * o - p.ty * 0.2, z: p.z + 4.1, tx: p.tx, ty: p.ty };
}

export class SignalLamps {
  constructor(scene, lines, index) {
    this.lines = lines;
    this.index = index;
    const g = new THREE.BufferGeometry();
    for (const [k, size] of Object.entries(FIELDS)) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(MOST * size), size));
    this.pts = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        premultipliedAlpha: true,
        uniforms: { uH: { value: 900 } },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
      }),
    );
    this.pts.frustumCulled = false;
    this.pts.renderOrder = 5; // over other see-through things such as haze and wires
    scene.add(this.pts);
    this.t = 0;
  }
  /**
   * @param {number} x @param {number} y where the camera is
   * @param {Map<object, {asp: number, side: number}>} shown signals that show one train something of its own
   * @param {number} h height of the picture in dots
   * @param {object[]} [more] lines of other railways whose signals are in view
   */
  update(x, y, shown, h, more = []) {
    this.pts.material.uniforms.uH.value = h;
    if (this.t++ % EVERY) return;
    this.n = 0;
    for (const l of more.length ? [...this.lines, ...more] : this.lines)
      for (const s of l.sig) {
        const w = (s.w ||= placeOf(this.index, l, s));
        if (Math.abs(w.x - x) > REACH || Math.abs(w.y - y) > REACH) continue;
        const own = shown?.get(s);
        for (const [i, c] of ON[own?.asp ?? s.asp]) this.put(w, 0, 0.17 + i * 0.37, LAMP[c], 1);
        if (own?.side && own.asp > 0) eachLamp(own.side, (right, up) => this.put(w, right, up, LAMP.w, 0.62));
      }
    this.pts.geometry.setDrawRange(0, this.n);
    for (const k of Object.keys(FIELDS)) this.pts.geometry.attributes[k].needsUpdate = true;
  }
  put(w, right, up, colour, big) {
    if (this.n >= MOST) return;
    const A = this.pts.geometry.attributes;
    A.position.setXYZ(this.n, w.x + w.ty * right, w.z + up, -(w.y - w.tx * right));
    A.color.setXYZ(this.n, colour.r, colour.g, colour.b);
    A.dir.setXYZ(this.n, -w.tx, 0, w.ty);
    A.big.setX(this.n++, big);
  }
}
