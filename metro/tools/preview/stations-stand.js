// Plain stand-ins for what others build: deck, rails, tubes, road, and two trains.
import * as THREE from 'three';
import { Mesher, solid2 } from '../../src/kit/mesher.js';
import { rakeOf } from '../../src/sim/rakes.js';
import { doorSpots } from '../../src/world/rake/layout.js';

export function standIn(scene, line, stop, ground, bore) {
  const p0 = line.at(stop.s, 1, 0);
  const m = new Mesher(p0.x, p0.y, p0.z);
  const [reach, L] = [420, line.platform];
  const S = [];
  for (let d = -reach; d <= reach; d += 5) S.push({ ...line.at(stop.s + d, 1, 0), d });
  const edgeAt = (d) => ({ ...line.at(stop.s + d, 1, 0), d });
  const cut = [
    [...S.filter((s) => s.d < -L), edgeAt(-L)],
    [edgeAt(L), ...S.filter((s) => s.d > L)],
  ];
  for (const k of [-1, 1]) {
    const o = k * (p0.gap / 2);
    const bed = bore ? -0.45 : -0.42;
    m.sweep(S, [[o - 1.6, bed], [o + 1.6, bed]], '#77766f'); // prettier-ignore
    for (const r of [-0.7175, 0.7175]) m.sweep(S, [[o + r - 0.035, bed], [o + r - 0.035, 0], [o + r + 0.035, 0], [o + r + 0.035, bed]], ['#5b4a3c', '#c9ccce', '#5b4a3c']); // prettier-ignore
  }
  if (!bore) {
    const e = p0.gap / 2 + 2.55;
    m.sweep(S, [[-e, 0.72], [-e, -0.72], [-3, -1.05], [-1, -2.4], [1, -2.4], [3, -1.05], [e, -0.72], [e, 0.72], [e - 0.2, 0.72], [e - 0.2, -0.42], [-e + 0.2, -0.42], [-e + 0.2, 0.72], [-e, 0.72]].reverse(), '#b0aea6'); // prettier-ignore
  }
  scene.add(m.mesh(bore ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, color: '#8a8a8a' }) : solid2, { cast: true }));
  const land = new Mesher(p0.x, p0.y, p0.z);
  const G = S.map((s) => ({ ...s, z: ground(s.x, s.y) }));
  land.sweep(G, [[-300, -0.05], [-11, -0.05]], '#8a8168'); // prettier-ignore
  land.sweep(G, [[11, -0.05], [300, -0.05]], '#8a8168'); // prettier-ignore
  land.sweep(G, [[-14, 0.12], [-11, 0.12], [-11, 0], [11, 0], [11, 0.12], [14, 0.12]], ['#b5aea0', '#77736a', '#4b4c4e', '#77736a', '#b5aea0']); // prettier-ignore
  for (const o of [-7.5, -4, 4, 7.5]) for (let i = 0; i + 1 < G.length; i += 2) land.sweep(G.slice(i, i + 2), [[o - 0.07, 0.02], [o + 0.07, 0.02]], '#d9d8d0'); // prettier-ignore
  const flat = land.mesh(solid2);
  scene.add(flat);
  const tube = bore ? tubes(cut, p0) : null;
  if (tube) scene.add(tube);
  const trains = [1, -1].map((dir) => train(line, stop, dir));
  scene.add(...trains.map((t) => t.group));
  return {
    show(list, under, night) {
      if (tube) tube.visible = under > 0.5;
      trains.forEach((t, i) => {
        t.group.visible = !!list && list[i] !== undefined && list[i] !== null;
        if (t.group.visible) t.place(list[i]);
        t.mat.emissiveIntensity = under > 0.5 ? 0.75 : 0.1 + 0.3 * night;
      });
    },
  };
}
function tubes(cut, p0) {
  const g = new THREE.Group();
  const m = new Mesher(p0.x, p0.y, p0.z);
  for (const S of cut)
    for (const k of [-1, 1]) {
      const ring = Array.from({ length: 25 }, (_, i) => [k * (p0.gap / 2) + Math.cos((i / 24) * 6.2832) * 2.75, 1.75 + Math.sin((i / 24) * 6.2832) * 2.75]);
      m.sweep(S, ring, '#3b3d3c');
    }
  g.add(m.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  return g;
}
function train(line, stop, dir) {
  const rake = rakeOf(stop.l);
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.3, emissive: '#ffffff', side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => (s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=diffuseColor.rgb;'));
  const cars = Array.from({ length: line.cars }, () => {
    const m = new Mesher();
    const [l, w] = [rake.carL - 0.5, rake.width];
    m.box(0, 0, 0.25, l, w, 0.95, 0, rake.paint.body);
    m.box(0, 0, 1.2, l, w, 1, 0, rake.paint.band);
    m.box(0, 0, 2.2, l, w - 0.02, 0.85, 0, '#1a2126');
    m.box(0, 0, 3.05, l, w, 0.55, 0, rake.paint.body);
    m.box(0, 0, 3.6, l, w - 0.5, 0.25, 0, rake.paint.roof);
    for (const x of doorSpots(rake)) for (const s of [-1, 1]) m.box(x, (s * w) / 2, 1.13, 1.4, 0.05, 1.95, 0, rake.paint.door);
    const mesh = m.mesh(mat, { cast: true });
    mesh.matrixAutoUpdate = true;
    group.add(mesh);
    return mesh;
  });
  /** puts the middle of the train d metres from the stop */
  const place = (d) =>
    cars.forEach((c, i) => {
      const p = line.at(stop.s + d + (i - (line.cars - 1) / 2) * line.carL, 1, dir);
      c.position.set(p.x, p.z, -p.y);
      c.rotation.y = Math.atan2(p.ty, p.tx);
    });
  return { group, mat, place };
}
